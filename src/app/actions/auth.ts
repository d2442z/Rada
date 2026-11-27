"use server";

import { redirect } from "next/navigation";
import { and, eq, gt, isNull } from "drizzle-orm";
import { db } from "@/db";
import { passwordResets, sessions, users } from "@/db/schema";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import {
  createSession,
  destroySession,
  newToken,
  requireUser,
  sha256,
} from "@/lib/auth/session";
import { MSG, type ActionState } from "@/lib/action-state";
import { clientIp, rateLimit, RATE_LIMIT_MESSAGE } from "@/lib/rate-limit";
import {
  changePasswordSchema,
  forgotSchema,
  formToObject,
  loginSchema,
  profileSchema,
  registerSchema,
  resetSchema,
  zodToState,
} from "@/lib/validation";

// Used to equalize timing when the account does not exist.
const DUMMY_HASH =
  "scrypt$16384$8$1$00000000000000000000000000000000$" + "0".repeat(128);

export async function registerAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const ip = await clientIp();
  if (!rateLimit(`register:${ip}`, 10, 60 * 60_000).ok) return { ok: false, error: RATE_LIMIT_MESSAGE };

  const parsed = registerSchema.safeParse(formToObject(fd));
  if (!parsed.success) return zodToState(parsed.error);
  const d = parsed.data;

  const [exists] = await db.select({ id: users.id }).from(users).where(eq(users.email, d.email));
  if (exists) {
    return { ok: false, error: MSG.invalid, fieldErrors: { email: "این ایمیل قبلاً ثبت‌نام کرده است" } };
  }
  let userId: number;
  try {
    const [u] = await db
      .insert(users)
      .values({
        fullName: d.fullName,
        email: d.email,
        phone: d.phone,
        passwordHash: await hashPassword(d.password),
      })
      .returning({ id: users.id });
    userId = u.id;
  } catch {
    return { ok: false, error: "این ایمیل قبلاً ثبت‌نام کرده است" };
  }
  await createSession(userId);
  redirect("/dashboard");
}

export async function loginAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const ip = await clientIp();
  const parsed = loginSchema.safeParse(formToObject(fd));
  if (!parsed.success) return zodToState(parsed.error);
  const { email, password } = parsed.data;

  if (
    !rateLimit(`login-ip:${ip}`, 30, 10 * 60_000).ok ||
    !rateLimit(`login:${email}`, 8, 10 * 60_000).ok
  ) {
    return { ok: false, error: RATE_LIMIT_MESSAGE };
  }

  const [user] = await db
    .select()
    .from(users)
    .where(and(eq(users.email, email), isNull(users.deletedAt)));
  const valid = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !valid) return { ok: false, error: "ایمیل یا رمز عبور اشتباه است" };
  if (!user.isActive) return { ok: false, error: "حساب کاربری شما غیرفعال شده است. با پشتیبانی تماس بگیرید." };

  await createSession(user.id);
  redirect(user.role === "admin" ? "/admin" : "/dashboard");
}

export async function logoutAction(): Promise<void> {
  await destroySession();
  redirect("/");
}

export async function forgotPasswordAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const ip = await clientIp();
  if (!rateLimit(`forgot:${ip}`, 5, 15 * 60_000).ok) return { ok: false, error: RATE_LIMIT_MESSAGE };
  const parsed = forgotSchema.safeParse(formToObject(fd));
  if (!parsed.success) return zodToState(parsed.error);

  const generic: ActionState = {
    ok: true,
    message: "اگر ایمیل واردشده در سامانه ثبت شده باشد، پیوند بازیابی رمز عبور برای شما ارسال می‌شود.",
  };
  const [user] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.email, parsed.data.email), eq(users.isActive, true), isNull(users.deletedAt)));
  if (!user) return generic;

  const token = newToken();
  await db.insert(passwordResets).values({
    userId: user.id,
    tokenHash: sha256(token),
    expiresAt: new Date(Date.now() + 30 * 60_000),
  });
  const link = `/reset-password/${token}`;
  // No SMTP provider is wired in the MVP: the link is written to the server log.
  // For local demos set RESET_LINK_IN_RESPONSE=true to also show it on screen.
  console.info(`[password-reset] ${parsed.data.email} -> ${link}`);
  if (process.env.RESET_LINK_IN_RESPONSE === "true") return { ...generic, data: { link } };
  return generic;
}

export async function resetPasswordAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const ip = await clientIp();
  if (!rateLimit(`reset:${ip}`, 10, 15 * 60_000).ok) return { ok: false, error: RATE_LIMIT_MESSAGE };
  const parsed = resetSchema.safeParse(formToObject(fd));
  if (!parsed.success) return zodToState(parsed.error);

  const hash = sha256(parsed.data.token);
  const [row] = await db
    .select()
    .from(passwordResets)
    .where(
      and(
        eq(passwordResets.tokenHash, hash),
        isNull(passwordResets.usedAt),
        gt(passwordResets.expiresAt, new Date()),
      ),
    );
  if (!row) return { ok: false, error: "پیوند بازیابی نامعتبر است یا منقضی شده است" };

  const passwordHash = await hashPassword(parsed.data.password);
  await db.transaction(async (tx) => {
    await tx.update(users).set({ passwordHash }).where(eq(users.id, row.userId));
    await tx.update(passwordResets).set({ usedAt: new Date() }).where(eq(passwordResets.id, row.id));
    await tx.delete(sessions).where(eq(sessions.userId, row.userId));
  });
  redirect("/login?reset=1");
}

export async function updateProfileAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  const parsed = profileSchema.safeParse(formToObject(fd));
  if (!parsed.success) return zodToState(parsed.error);
  await db
    .update(users)
    .set({ fullName: parsed.data.fullName, phone: parsed.data.phone })
    .where(eq(users.id, user.id));
  return { ok: true, message: MSG.success };
}

export async function changePasswordAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  if (!rateLimit(`chpw:${user.id}`, 10, 15 * 60_000).ok) return { ok: false, error: RATE_LIMIT_MESSAGE };
  const parsed = changePasswordSchema.safeParse(formToObject(fd));
  if (!parsed.success) return zodToState(parsed.error);

  const [row] = await db.select({ hash: users.passwordHash }).from(users).where(eq(users.id, user.id));
  if (!(await verifyPassword(parsed.data.currentPassword, row.hash))) {
    return { ok: false, error: MSG.invalid, fieldErrors: { currentPassword: "رمز عبور فعلی نادرست است" } };
  }
  await db
    .update(users)
    .set({ passwordHash: await hashPassword(parsed.data.password) })
    .where(eq(users.id, user.id));
  return { ok: true, message: "رمز عبور با موفقیت تغییر کرد" };
}
