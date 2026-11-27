import { z } from "zod";
import { normalizeDigits } from "@/lib/fa";
import type { ActionState } from "@/lib/action-state";
import { MSG } from "@/lib/action-state";

export const fullNameSchema = z
  .string({ error: "نام و نام خانوادگی را وارد کنید" })
  .trim()
  .min(3, "نام و نام خانوادگی باید حداقل ۳ حرف باشد")
  .max(120, "نام و نام خانوادگی بیش از حد طولانی است");

export const emailSchema = z
  .string({ error: "ایمیل را وارد کنید" })
  .trim()
  .toLowerCase()
  .max(190, "ایمیل بیش از حد طولانی است")
  .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "ایمیل واردشده معتبر نیست");

export const phoneSchema = z
  .string({ error: "شماره تلفن همراه را وارد کنید" })
  .trim()
  .transform(normalizeDigits)
  .refine((v) => /^09\d{9}$/.test(v), "شماره تلفن همراه معتبر نیست (مثال: ۰۹۱۲۳۴۵۶۷۸۹)");

export const passwordSchema = z
  .string({ error: "رمز عبور را وارد کنید" })
  .min(8, "رمز عبور باید حداقل ۸ نویسه باشد")
  .max(128, "رمز عبور بیش از حد طولانی است")
  .refine((v) => /[A-Za-z]/.test(v) && /\d/.test(v), "رمز عبور باید شامل حرف و عدد باشد");

export const registerSchema = z
  .object({
    fullName: fullNameSchema,
    email: emailSchema,
    phone: phoneSchema,
    password: passwordSchema,
    confirmPassword: z.string({ error: "تکرار رمز عبور را وارد کنید" }),
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ["confirmPassword"],
    message: "رمز عبور و تکرار آن یکسان نیستند",
  });

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string({ error: "رمز عبور را وارد کنید" }).min(1, "رمز عبور را وارد کنید"),
});

export const forgotSchema = z.object({ email: emailSchema });

export const resetSchema = z
  .object({
    token: z.string().min(10).max(128),
    password: passwordSchema,
    confirmPassword: z.string({ error: "تکرار رمز عبور را وارد کنید" }),
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ["confirmPassword"],
    message: "رمز عبور و تکرار آن یکسان نیستند",
  });

export const profileSchema = z.object({
  fullName: fullNameSchema,
  phone: phoneSchema,
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "رمز عبور فعلی را وارد کنید"),
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ["confirmPassword"],
    message: "رمز عبور و تکرار آن یکسان نیستند",
  });

/** Convert a Zod failure into a per-field error map (first message per field). */
export function zodToState(error: z.ZodError): ActionState {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "_");
    if (!fieldErrors[key]) fieldErrors[key] = issue.message;
  }
  return { ok: false, error: MSG.invalid, fieldErrors };
}

export function formToObject(fd: FormData): Record<string, FormDataEntryValue> {
  const o: Record<string, FormDataEntryValue> = {};
  for (const [k, v] of fd.entries()) if (!k.startsWith("$ACTION")) o[k] = v;
  return o;
}

/** Parses an optional positive integer from user input (supports Persian digits). */
export function toInt(v: FormDataEntryValue | null | undefined): number | null {
  if (v === null || v === undefined) return null;
  const s = normalizeDigits(String(v)).trim();
  if (!/^-?\d+$/.test(s)) return null;
  return parseInt(s, 10);
}
