"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  examGroups,
  fields,
  questionExplanations,
  questionOptions,
  questions,
  sessions,
  subjects,
  topics,
  users,
} from "@/db/schema";
import { requireAdmin } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { MSG, type ActionState } from "@/lib/action-state";
import { fullNameSchema, phoneSchema, toInt, zodToState } from "@/lib/validation";
import { saveImage } from "@/server/media";

const refresh = () => revalidatePath("/", "layout");

/* ------------------------------------------------------------------ */
/* Academic structure                                                  */
/* ------------------------------------------------------------------ */
const nameSchema = z.string().trim().min(2, "عنوان باید حداقل ۲ حرف باشد").max(120, "عنوان بیش از حد طولانی است");

export async function saveStructureAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const kind = String(fd.get("kind"));
  const id = toInt(fd.get("id"));
  const name = nameSchema.safeParse(fd.get("name"));
  if (!name.success) return { ok: false, error: MSG.invalid, fieldErrors: { name: name.error.issues[0].message } };

  if (kind === "field") {
    const description = String(fd.get("description") ?? "").trim().slice(0, 500) || null;
    if (id) await db.update(fields).set({ name: name.data, description }).where(and(eq(fields.id, id), isNull(fields.deletedAt)));
    else await db.insert(fields).values({ name: name.data, description });
  } else if (kind === "group" || kind === "subject") {
    const fieldId = toInt(fd.get("fieldId"));
    const [f] = fieldId
      ? await db.select({ id: fields.id }).from(fields).where(and(eq(fields.id, fieldId), isNull(fields.deletedAt)))
      : [];
    if (!f) return { ok: false, error: MSG.invalid, fieldErrors: { fieldId: "رشته تحصیلی را انتخاب کنید" } };
    const table = kind === "group" ? examGroups : subjects;
    if (id) await db.update(table).set({ name: name.data, fieldId: f.id }).where(and(eq(table.id, id), isNull(table.deletedAt)));
    else await db.insert(table).values({ name: name.data, fieldId: f.id });
  } else if (kind === "topic") {
    const subjectId = toInt(fd.get("subjectId"));
    const [s] = subjectId
      ? await db.select({ id: subjects.id }).from(subjects).where(and(eq(subjects.id, subjectId), isNull(subjects.deletedAt)))
      : [];
    if (!s) return { ok: false, error: MSG.invalid, fieldErrors: { subjectId: "درس را انتخاب کنید" } };
    if (id) await db.update(topics).set({ name: name.data, subjectId: s.id }).where(and(eq(topics.id, id), isNull(topics.deletedAt)));
    else await db.insert(topics).values({ name: name.data, subjectId: s.id });
  } else {
    return { ok: false, error: MSG.invalid };
  }
  await audit(admin.id, id ? `${kind}.update` : `${kind}.create`, kind, id ?? undefined, { name: name.data });
  refresh();
  return { ok: true, message: MSG.success };
}

async function questionCount(where: ReturnType<typeof eq>) {
  const [r] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(questions)
    .where(and(isNull(questions.deletedAt), where));
  return r.n;
}

/** Soft-deletes a structure entity; refuses while live questions still reference it. */
export async function deleteStructureAction(kind: string, id: number): Promise<ActionState> {
  const admin = await requireAdmin();
  if (!Number.isInteger(id)) return { ok: false, error: MSG.invalid };
  const now = new Date();
  const inUse = "این مورد دارای سؤال است. ابتدا سؤالات مرتبط را حذف یا منتقل کنید.";

  if (kind === "field") {
    if (await questionCount(eq(questions.fieldId, id))) return { ok: false, error: inUse };
    await db.transaction(async (tx) => {
      const subs = await tx.select({ id: subjects.id }).from(subjects).where(eq(subjects.fieldId, id));
      if (subs.length)
        await tx.update(topics).set({ deletedAt: now }).where(inArray(topics.subjectId, subs.map((s) => s.id)));
      await tx.update(subjects).set({ deletedAt: now }).where(eq(subjects.fieldId, id));
      await tx.update(examGroups).set({ deletedAt: now }).where(eq(examGroups.fieldId, id));
      await tx.update(fields).set({ deletedAt: now }).where(eq(fields.id, id));
    });
  } else if (kind === "group") {
    if (await questionCount(eq(questions.examGroupId, id))) return { ok: false, error: inUse };
    await db.update(examGroups).set({ deletedAt: now }).where(eq(examGroups.id, id));
  } else if (kind === "subject") {
    if (await questionCount(eq(questions.subjectId, id))) return { ok: false, error: inUse };
    await db.transaction(async (tx) => {
      await tx.update(topics).set({ deletedAt: now }).where(eq(topics.subjectId, id));
      await tx.update(subjects).set({ deletedAt: now }).where(eq(subjects.id, id));
    });
  } else if (kind === "topic") {
    if (await questionCount(eq(questions.topicId, id))) return { ok: false, error: inUse };
    await db.update(topics).set({ deletedAt: now }).where(eq(topics.id, id));
  } else {
    return { ok: false, error: MSG.invalid };
  }
  await audit(admin.id, `${kind}.delete`, kind, id);
  refresh();
  return { ok: true, message: MSG.success };
}

/* ------------------------------------------------------------------ */
/* Users                                                               */
/* ------------------------------------------------------------------ */
const userUpdateSchema = z.object({
  id: z.number().int().positive(),
  fullName: fullNameSchema,
  phone: phoneSchema,
  role: z.enum(["candidate", "admin"]),
  isActive: z.boolean(),
});

export async function updateUserAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const parsed = userUpdateSchema.safeParse({
    id: toInt(fd.get("id")),
    fullName: fd.get("fullName"),
    phone: fd.get("phone"),
    role: fd.get("role"),
    isActive: fd.get("isActive") === "on",
  });
  if (!parsed.success) return zodToState(parsed.error);
  const d = parsed.data;
  if (d.id === admin.id && (d.role !== "admin" || !d.isActive)) {
    return { ok: false, error: "نمی‌توانید نقش یا وضعیت حساب خودتان را کاهش دهید" };
  }
  await db.transaction(async (tx) => {
    await tx
      .update(users)
      .set({ fullName: d.fullName, phone: d.phone, role: d.role, isActive: d.isActive })
      .where(and(eq(users.id, d.id), isNull(users.deletedAt)));
    if (!d.isActive) await tx.delete(sessions).where(eq(sessions.userId, d.id));
  });
  await audit(admin.id, "user.update", "user", d.id, { role: d.role, isActive: d.isActive });
  refresh();
  return { ok: true, message: MSG.success };
}

/* ------------------------------------------------------------------ */
/* Questions                                                           */
/* ------------------------------------------------------------------ */
export type QuestionData = {
  fieldId: number;
  examGroupId: number | null;
  subjectId: number;
  topicId: number | null;
  year: number | null;
  examType: "official" | "mock" | "practice";
  number: number | null;
  difficulty: "easy" | "medium" | "hard";
  text: string;
  source: string | null;
  status: "draft" | "published";
  options: string[];
  correct: number; // 1-based
  explanation: string | null;
};

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

async function writeQuestion(
  tx: Tx,
  id: number | null,
  d: QuestionData,
  userId: number,
  imageId: number | null | undefined, // undefined = keep existing
): Promise<number> {
  const base = {
    fieldId: d.fieldId,
    examGroupId: d.examGroupId,
    subjectId: d.subjectId,
    topicId: d.topicId,
    year: d.year,
    examType: d.examType,
    number: d.number,
    difficulty: d.difficulty,
    text: d.text,
    source: d.source,
    status: d.status,
  };
  let qid = id;
  if (qid) {
    await tx
      .update(questions)
      .set({ ...base, ...(imageId !== undefined ? { imageId } : {}) })
      .where(and(eq(questions.id, qid), isNull(questions.deletedAt)));
    await tx.delete(questionOptions).where(eq(questionOptions.questionId, qid));
  } else {
    const [r] = await tx
      .insert(questions)
      .values({ ...base, imageId: imageId ?? null, createdBy: userId })
      .returning({ id: questions.id });
    qid = r.id;
  }
  await tx.insert(questionOptions).values(
    d.options.map((text, i) => ({ questionId: qid!, position: i + 1, text, isCorrect: i + 1 === d.correct })),
  );
  if (d.explanation) {
    await tx
      .insert(questionExplanations)
      .values({ questionId: qid, body: d.explanation })
      .onConflictDoUpdate({ target: questionExplanations.questionId, set: { body: d.explanation } });
  } else {
    await tx.delete(questionExplanations).where(eq(questionExplanations.questionId, qid));
  }
  return qid;
}

const questionSchema = z.object({
  fieldId: z.number({ error: "رشته تحصیلی را انتخاب کنید" }).int().positive(),
  examGroupId: z.number().int().positive().nullable(),
  subjectId: z.number({ error: "درس را انتخاب کنید" }).int().positive(),
  topicId: z.number().int().positive().nullable(),
  year: z.number().int().min(1300, "سال کنکور معتبر نیست").max(1600, "سال کنکور معتبر نیست").nullable(),
  examType: z.enum(["official", "mock", "practice"]),
  number: z.number().int().min(1).max(1000).nullable(),
  difficulty: z.enum(["easy", "medium", "hard"]),
  text: z.string().trim().min(5, "متن سؤال باید حداقل ۵ نویسه باشد").max(8000, "متن سؤال بیش از حد طولانی است"),
  source: z.string().trim().max(250).nullable(),
  status: z.enum(["draft", "published"]),
  options: z
    .array(z.string().trim().min(1, "متن همه گزینه‌ها باید پر باشد").max(2000))
    .min(2, "حداقل دو گزینه لازم است")
    .max(6),
  correct: z.number({ error: "پاسخ صحیح را انتخاب کنید" }).int().min(1),
  explanation: z.string().trim().max(8000).nullable(),
});

/** Verifies that group/subject/topic really belong to the chosen field (server-side integrity). */
async function checkHierarchy(d: QuestionData): Promise<string | null> {
  const [s] = await db
    .select({ fieldId: subjects.fieldId })
    .from(subjects)
    .where(and(eq(subjects.id, d.subjectId), isNull(subjects.deletedAt)));
  if (!s || s.fieldId !== d.fieldId) return "درس انتخاب‌شده متعلق به این رشته نیست";
  if (d.topicId) {
    const [t] = await db
      .select({ subjectId: topics.subjectId })
      .from(topics)
      .where(and(eq(topics.id, d.topicId), isNull(topics.deletedAt)));
    if (!t || t.subjectId !== d.subjectId) return "مبحث انتخاب‌شده متعلق به این درس نیست";
  }
  if (d.examGroupId) {
    const [g] = await db
      .select({ fieldId: examGroups.fieldId })
      .from(examGroups)
      .where(and(eq(examGroups.id, d.examGroupId), isNull(examGroups.deletedAt)));
    if (!g || g.fieldId !== d.fieldId) return "گروه آزمایشی انتخاب‌شده متعلق به این رشته نیست";
  }
  return null;
}

export async function saveQuestionAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = toInt(fd.get("id"));
  const optCount = Math.min(6, Math.max(2, toInt(fd.get("optionCount")) ?? 4));
  const options: string[] = [];
  for (let i = 1; i <= optCount; i++) options.push(String(fd.get(`option_${i}`) ?? ""));
  const nullableStr = (k: string) => String(fd.get(k) ?? "").trim() || null;

  const parsed = questionSchema.safeParse({
    fieldId: toInt(fd.get("fieldId")) ?? undefined,
    examGroupId: toInt(fd.get("examGroupId")),
    subjectId: toInt(fd.get("subjectId")) ?? undefined,
    topicId: toInt(fd.get("topicId")),
    year: toInt(fd.get("year")),
    examType: fd.get("examType"),
    number: toInt(fd.get("number")),
    difficulty: fd.get("difficulty"),
    text: String(fd.get("text") ?? ""),
    source: nullableStr("source"),
    status: fd.get("status"),
    options,
    correct: toInt(fd.get("correct")) ?? undefined,
    explanation: nullableStr("explanation"),
  });
  if (!parsed.success) return zodToState(parsed.error);
  const d = parsed.data as QuestionData;
  if (d.correct > d.options.length) return { ok: false, error: "پاسخ صحیح را انتخاب کنید", fieldErrors: { correct: "پاسخ صحیح را انتخاب کنید" } };
  const hierarchyError = await checkHierarchy(d);
  if (hierarchyError) return { ok: false, error: hierarchyError };

  let imageId: number | null | undefined = undefined;
  const file = fd.get("image");
  if (file instanceof File && file.size > 0) {
    const up = await saveImage(file, admin.id);
    if (!up.ok) return { ok: false, error: up.error, fieldErrors: { image: up.error } };
    imageId = up.id;
  } else if (fd.get("removeImage") === "on") {
    imageId = null;
  }

  const qid = await db.transaction((tx) => writeQuestion(tx, id, d, admin.id, imageId));
  await audit(admin.id, id ? "question.update" : "question.create", "question", qid);
  refresh();
  redirect("/admin/questions?saved=1");
}

export async function deleteQuestionAction(id: number): Promise<ActionState> {
  const admin = await requireAdmin();
  if (!Number.isInteger(id)) return { ok: false, error: MSG.invalid };
  await db.update(questions).set({ deletedAt: new Date(), status: "draft" }).where(eq(questions.id, id));
  await audit(admin.id, "question.delete", "question", id);
  refresh();
  return { ok: true, message: MSG.success };
}

export async function setQuestionStatusAction(id: number, status: "draft" | "published"): Promise<ActionState> {
  const admin = await requireAdmin();
  if (!Number.isInteger(id) || !["draft", "published"].includes(status)) return { ok: false, error: MSG.invalid };
  await db.update(questions).set({ status }).where(and(eq(questions.id, id), isNull(questions.deletedAt)));
  await audit(admin.id, status === "published" ? "question.publish" : "question.unpublish", "question", id);
  refresh();
  return { ok: true, message: MSG.success };
}

/* ------------------------------------------------------------------ */
/* Bulk import                                                         */
/* ------------------------------------------------------------------ */
const importItem = z.object({
  field: z.string().trim().min(1),
  group: z.string().trim().optional(),
  subject: z.string().trim().min(1),
  topic: z.string().trim().optional(),
  year: z.number().int().min(1300).max(1600).optional(),
  examType: z.enum(["official", "mock", "practice"]).default("official"),
  number: z.number().int().min(1).max(1000).optional(),
  difficulty: z.enum(["easy", "medium", "hard"]).default("medium"),
  text: z.string().trim().min(5).max(8000),
  options: z.array(z.string().trim().min(1).max(2000)).min(2).max(6),
  correct: z.number().int().min(1),
  explanation: z.string().trim().max(8000).optional(),
  source: z.string().trim().max(250).optional(),
  status: z.enum(["draft", "published"]).default("draft"),
});

const MAX_IMPORT = 500;

/** All-or-nothing import: any invalid record aborts the whole batch and is reported. */
export async function importQuestionsAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  let raw = String(fd.get("json") ?? "");
  const file = fd.get("file");
  if (file instanceof File && file.size > 0) {
    if (file.size > 2 * 1024 * 1024) return { ok: false, error: "حجم فایل نباید بیشتر از ۲ مگابایت باشد" };
    raw = await file.text();
  }
  if (!raw.trim()) return { ok: false, error: "محتوای فایل یا متن واردشده خالی است" };

  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return { ok: false, error: "قالب JSON معتبر نیست" };
  }
  if (!Array.isArray(data) || data.length === 0) return { ok: false, error: "فایل باید شامل آرایه‌ای از سؤالات باشد" };
  if (data.length > MAX_IMPORT) return { ok: false, error: `حداکثر ${MAX_IMPORT} سؤال در هر بار قابل درون‌ریزی است` };

  const [F, G, S, T] = await Promise.all([
    db.select().from(fields).where(isNull(fields.deletedAt)),
    db.select().from(examGroups).where(isNull(examGroups.deletedAt)),
    db.select().from(subjects).where(isNull(subjects.deletedAt)),
    db.select().from(topics).where(isNull(topics.deletedAt)),
  ]);

  const errors: string[] = [];
  const prepared: QuestionData[] = [];
  const fa = (n: number) => n.toLocaleString("fa-IR");
  data.forEach((item, idx) => {
    const row = `ردیف ${fa(idx + 1)}`;
    const p = importItem.safeParse(item);
    if (!p.success) {
      const issue = p.error.issues[0];
      errors.push(`${row}: مقدار «${issue.path.join(".")}» معتبر نیست`);
      return;
    }
    const v = p.data;
    if (v.correct > v.options.length) return void errors.push(`${row}: شماره پاسخ صحیح خارج از محدوده گزینه‌هاست`);
    const f = F.find((x) => x.name === v.field);
    if (!f) return void errors.push(`${row}: رشته «${v.field}» یافت نشد`);
    const s = S.find((x) => x.fieldId === f.id && x.name === v.subject);
    if (!s) return void errors.push(`${row}: درس «${v.subject}» در رشته «${v.field}» یافت نشد`);
    let topicId: number | null = null;
    if (v.topic) {
      const t = T.find((x) => x.subjectId === s.id && x.name === v.topic);
      if (!t) return void errors.push(`${row}: مبحث «${v.topic}» در درس «${v.subject}» یافت نشد`);
      topicId = t.id;
    }
    let groupId: number | null = null;
    if (v.group) {
      const g = G.find((x) => x.fieldId === f.id && x.name === v.group);
      if (!g) return void errors.push(`${row}: گروه «${v.group}» یافت نشد`);
      groupId = g.id;
    }
    prepared.push({
      fieldId: f.id,
      examGroupId: groupId,
      subjectId: s.id,
      topicId,
      year: v.year ?? null,
      examType: v.examType,
      number: v.number ?? null,
      difficulty: v.difficulty,
      text: v.text,
      source: v.source ?? null,
      status: v.status,
      options: v.options,
      correct: v.correct,
      explanation: v.explanation || null,
    });
  });

  if (errors.length) {
    return {
      ok: false,
      error: `درون‌ریزی انجام نشد؛ ${fa(errors.length)} خطا یافت شد. هیچ سؤالی ثبت نشد.`,
      data: { errors: errors.slice(0, 50).join("\n") },
    };
  }
  await db.transaction(async (tx) => {
    for (const q of prepared) await writeQuestion(tx, null, q, admin.id, null);
  });
  await audit(admin.id, "question.import", "question", undefined, { count: prepared.length });
  refresh();
  return { ok: true, message: `${fa(prepared.length)} سؤال با موفقیت درون‌ریزی شد` };
}

