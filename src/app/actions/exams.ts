"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { examGroups, fields, type ExamFilters } from "@/db/schema";
import { and, eq, isNull } from "drizzle-orm";
import { requireUser } from "@/lib/auth/session";
import { MSG, type ActionState } from "@/lib/action-state";
import { rateLimit, RATE_LIMIT_MESSAGE } from "@/lib/rate-limit";
import { toInt } from "@/lib/validation";
import {
  countAvailable,
  createExam,
  MAX_QUESTIONS,
  saveAnswer,
  setMarked,
  startAttempt,
  submitAttempt,
} from "@/server/exams";

const idList = z.array(z.number().int().positive()).max(200);

const filtersSchema = z.object({
  fieldId: z.number().int().positive(),
  examGroupId: z.number().int().positive().optional(),
  subjectIds: idList,
  topicIds: idList,
  years: z.array(z.number().int().min(1300).max(1600)).max(50),
  examTypes: z.array(z.enum(["official", "mock", "practice"])),
  difficulties: z.array(z.enum(["easy", "medium", "hard"])),
});

/** Live availability check used by the exam builder. */
export async function checkAvailabilityAction(raw: unknown): Promise<{ ok: boolean; available: number }> {
  await requireUser();
  const parsed = filtersSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, available: 0 };
  return { ok: true, available: await countAvailable(parsed.data as ExamFilters) };
}

const NEGATIVE: Record<string, number> = { none: 0, quarter: 0.25, third: 1 / 3 };

export async function createExamAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  if (!rateLimit(`exam-create:${user.id}`, 30, 60 * 60_000).ok) return { ok: false, error: RATE_LIMIT_MESSAGE };

  const ints = (name: string) => fd.getAll(name).map((v) => toInt(v)).filter((n): n is number => n !== null);
  const groupId = toInt(fd.get("examGroupId"));
  const filters = filtersSchema.safeParse({
    fieldId: toInt(fd.get("fieldId")),
    examGroupId: groupId ?? undefined,
    subjectIds: ints("subjectIds"),
    topicIds: ints("topicIds"),
    years: ints("years"),
    examTypes: fd.getAll("examTypes"),
    difficulties: fd.getAll("difficulties"),
  });
  const fieldErrors: Record<string, string> = {};
  if (!filters.success) {
    const bad = filters.error.issues[0]?.path[0];
    fieldErrors[String(bad ?? "fieldId")] = bad === "fieldId" ? "رشته تحصیلی را انتخاب کنید" : MSG.invalid;
  }
  const count = toInt(fd.get("count"));
  const duration = toInt(fd.get("durationMinutes"));
  if (!count || count < 1 || count > MAX_QUESTIONS)
    fieldErrors.count = `تعداد سؤالات باید بین ۱ تا ${MAX_QUESTIONS} باشد`;
  if (!duration || duration < 1 || duration > 300) fieldErrors.durationMinutes = "مدت زمان باید بین ۱ تا ۳۰۰ دقیقه باشد";
  if (!filters.success || !count || !duration || Object.keys(fieldErrors).length) {
    return { ok: false, error: MSG.invalid, fieldErrors };
  }

  const f = filters.data as ExamFilters;
  const [field] = await db.select({ id: fields.id }).from(fields).where(and(eq(fields.id, f.fieldId), isNull(fields.deletedAt)));
  if (!field) return { ok: false, error: MSG.invalid, fieldErrors: { fieldId: "رشته تحصیلی معتبر نیست" } };
  if (f.examGroupId) {
    const [g] = await db
      .select({ id: examGroups.id })
      .from(examGroups)
      .where(and(eq(examGroups.id, f.examGroupId), eq(examGroups.fieldId, f.fieldId)));
    if (!g) return { ok: false, error: MSG.invalid, fieldErrors: { examGroupId: "گروه آزمایشی معتبر نیست" } };
  }

  const coefficients: Record<string, number> = {};
  for (const sid of f.subjectIds) {
    const raw = String(fd.get(`coef_${sid}`) ?? "1").replace("٫", ".");
    const c = Number(raw);
    coefficients[String(sid)] = Number.isFinite(c) && c >= 0.5 && c <= 10 ? c : 1;
  }
  const title = String(fd.get("title") ?? "").trim().slice(0, 160);

  const res = await createExam(user.id, {
    title,
    filters: f,
    count,
    durationMinutes: duration,
    settings: { negativeMarking: NEGATIVE[String(fd.get("negative"))] ?? 0, coefficients },
  });
  if (!res.ok) {
    return {
      ok: false,
      error:
        res.available !== undefined
          ? `تعداد سؤالات موجود کافی نیست. فقط ${res.available.toLocaleString("fa-IR")} سؤال مطابق فیلترهای شما وجود دارد.`
          : res.error,
      fieldErrors: { count: "تعداد سؤالات موجود کافی نیست" },
    };
  }
  redirect(`/exams/${res.examId}`);
}

export async function startExamAction(examId: number): Promise<void> {
  const user = await requireUser();
  const attemptId = await startAttempt(user.id, examId);
  if (!attemptId) redirect("/exams");
  redirect(`/attempts/${attemptId}`);
}

export async function saveAnswerAction(attemptId: number, examQuestionId: number, position: number | null) {
  const user = await requireUser();
  if (!Number.isInteger(attemptId) || !Number.isInteger(examQuestionId)) return { ok: false as const, code: "invalid" as const };
  return saveAnswer(user.id, attemptId, examQuestionId, position);
}

export async function markQuestionAction(attemptId: number, examQuestionId: number, marked: boolean) {
  const user = await requireUser();
  if (!Number.isInteger(attemptId) || !Number.isInteger(examQuestionId)) return { ok: false as const, code: "invalid" as const };
  return setMarked(user.id, attemptId, examQuestionId, marked);
}

export async function submitExamAction(attemptId: number) {
  const user = await requireUser();
  if (!Number.isInteger(attemptId)) return { ok: false };
  return submitAttempt(user.id, attemptId);
}
