import "server-only";
import { and, asc, desc, eq, inArray, isNull, lt, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import {
  examAttempts,
  examQuestions,
  exams,
  fields,
  questionExplanations,
  questionOptions,
  questions,
  subjects,
  topics,
  userAnswers,
  type ExamFilters,
  type ExamSettings,
  type QuestionSnapshot,
} from "@/db/schema";
import { gradeAnswers } from "@/lib/grading";

/** Grace period (ms) after the deadline during which late requests are still honoured. */
export const GRACE_MS = 3000;
export const MAX_QUESTIONS = 100;

/* ------------------------------------------------------------------ */
/* Generation                                                          */
/* ------------------------------------------------------------------ */
function examConditions(f: ExamFilters): SQL {
  const c: (SQL | undefined)[] = [
    isNull(questions.deletedAt),
    eq(questions.status, "published"),
    eq(questions.fieldId, f.fieldId),
    f.examGroupId ? eq(questions.examGroupId, f.examGroupId) : undefined,
    f.subjectIds.length ? inArray(questions.subjectId, f.subjectIds) : undefined,
    f.topicIds.length ? inArray(questions.topicId, f.topicIds) : undefined,
    f.years.length ? inArray(questions.year, f.years) : undefined,
    f.examTypes.length ? inArray(questions.examType, f.examTypes as ("official")[]) : undefined,
    f.difficulties.length ? inArray(questions.difficulty, f.difficulties as ("easy")[]) : undefined,
  ];
  return and(...c) as SQL;
}

export async function countAvailable(f: ExamFilters): Promise<number> {
  const [r] = await db.select({ n: sql<number>`count(*)::int` }).from(questions).where(examConditions(f));
  return r.n;
}

export type CreateExamInput = {
  title: string;
  filters: ExamFilters;
  count: number;
  durationMinutes: number;
  settings: ExamSettings;
};

export type CreateExamResult =
  | { ok: true; examId: number }
  | { ok: false; error: string; available?: number };

export async function createExam(userId: number, input: CreateExamInput): Promise<CreateExamResult> {
  const { filters, count } = input;
  return db.transaction(async (tx): Promise<CreateExamResult> => {
    const picked = await tx
      .select({ id: questions.id })
      .from(questions)
      .where(examConditions(filters))
      .orderBy(sql`random()`)
      .limit(count);

    if (picked.length < count) {
      return { ok: false, error: "تعداد سؤالات موجود کافی نیست", available: picked.length };
    }
    const ids = picked.map((p) => p.id);

    const [rows, opts, expls, [field]] = await Promise.all([
      tx
        .select({
          id: questions.id,
          text: questions.text,
          imageId: questions.imageId,
          difficulty: questions.difficulty,
          source: questions.source,
          year: questions.year,
          subjectId: questions.subjectId,
          subjectName: subjects.name,
          topicId: questions.topicId,
          topicName: topics.name,
        })
        .from(questions)
        .innerJoin(subjects, eq(subjects.id, questions.subjectId))
        .leftJoin(topics, eq(topics.id, questions.topicId))
        .where(inArray(questions.id, ids)),
      tx.select().from(questionOptions).where(inArray(questionOptions.questionId, ids)).orderBy(asc(questionOptions.position)),
      tx.select().from(questionExplanations).where(inArray(questionExplanations.questionId, ids)),
      tx.select({ name: fields.name }).from(fields).where(eq(fields.id, filters.fieldId)),
    ]);

    const byId = new Map(rows.map((r) => [r.id, r]));
    const snapshots = ids.map((id, i) => {
      const r = byId.get(id)!;
      const qOpts = opts.filter((o) => o.questionId === id);
      const correct = qOpts.find((o) => o.isCorrect);
      if (!correct || qOpts.length < 2) throw new Error(`Question ${id} is malformed`);
      const snapshot: QuestionSnapshot = {
        text: r.text,
        imageId: r.imageId,
        options: qOpts.map((o) => ({ position: o.position, text: o.text })),
        correctPosition: correct.position,
        explanation: expls.find((e) => e.questionId === id)?.body ?? null,
        difficulty: r.difficulty,
        source: r.source,
        year: r.year,
      };
      return {
        questionId: id,
        position: i + 1,
        subjectId: r.subjectId,
        subjectName: r.subjectName,
        topicId: r.topicId,
        topicName: r.topicName,
        snapshot,
      };
    });

    const [exam] = await tx
      .insert(exams)
      .values({
        userId,
        title: input.title || `آزمون ${field?.name ?? ""}`.trim(),
        fieldId: filters.fieldId,
        durationMinutes: input.durationMinutes,
        questionCount: count,
        filters,
        settings: input.settings,
      })
      .returning({ id: exams.id });
    await tx.insert(examQuestions).values(snapshots.map((s) => ({ ...s, examId: exam.id })));
    return { ok: true, examId: exam.id };
  });
}

/* ------------------------------------------------------------------ */
/* Attempts                                                            */
/* ------------------------------------------------------------------ */
async function finalizeAttempt(attemptId: number, reason: "submitted" | "expired"): Promise<boolean> {
  return db.transaction(async (tx) => {
    // Atomic claim: only one caller can move an attempt out of in_progress.
    const [claimed] = await tx
      .update(examAttempts)
      .set({
        status: reason,
        submittedAt: reason === "expired" ? sql`${examAttempts.endsAt}` : new Date(),
      })
      .where(and(eq(examAttempts.id, attemptId), eq(examAttempts.status, "in_progress")))
      .returning({ examId: examAttempts.examId });
    if (!claimed) return false;

    const [exam] = await tx.select({ settings: exams.settings }).from(exams).where(eq(exams.id, claimed.examId));
    const rows = await tx
      .select({
        examQuestionId: examQuestions.id,
        subjectId: examQuestions.subjectId,
        snapshot: examQuestions.snapshot,
        selected: userAnswers.selectedPosition,
      })
      .from(examQuestions)
      .leftJoin(
        userAnswers,
        and(eq(userAnswers.examQuestionId, examQuestions.id), eq(userAnswers.attemptId, attemptId)),
      )
      .where(eq(examQuestions.examId, claimed.examId));

    const result = gradeAnswers(
      rows.map((r) => ({
        examQuestionId: r.examQuestionId,
        subjectId: r.subjectId,
        correctPosition: r.snapshot.correctPosition,
        selected: r.selected,
      })),
      exam.settings,
    );

    const right = result.perQuestion.filter((p) => p.isCorrect === true).map((p) => p.examQuestionId);
    const wrong = result.perQuestion.filter((p) => p.isCorrect === false).map((p) => p.examQuestionId);
    if (right.length)
      await tx
        .update(userAnswers)
        .set({ isCorrect: true })
        .where(and(eq(userAnswers.attemptId, attemptId), inArray(userAnswers.examQuestionId, right)));
    if (wrong.length)
      await tx
        .update(userAnswers)
        .set({ isCorrect: false })
        .where(and(eq(userAnswers.attemptId, attemptId), inArray(userAnswers.examQuestionId, wrong)));

    await tx
      .update(examAttempts)
      .set({
        totalCount: result.total,
        correctCount: result.correct,
        wrongCount: result.wrong,
        unansweredCount: result.unanswered,
        percentage: result.percentageX100,
      })
      .where(eq(examAttempts.id, attemptId));
    return true;
  });
}

/** Loads an attempt owned by the user, auto-expiring it when the deadline has passed. */
export async function getAttempt(userId: number, attemptId: number) {
  const fetch = async () => {
    const [a] = await db
      .select()
      .from(examAttempts)
      .where(and(eq(examAttempts.id, attemptId), eq(examAttempts.userId, userId)));
    return a ?? null;
  };
  let a = await fetch();
  if (a && a.status === "in_progress" && Date.now() > a.endsAt.getTime() + GRACE_MS) {
    await finalizeAttempt(a.id, "expired");
    a = await fetch();
  }
  return a;
}

/** Finalizes every overdue in-progress attempt of the user (used by list pages). */
export async function expireOverdueAttempts(userId: number) {
  const overdue = await db
    .select({ id: examAttempts.id })
    .from(examAttempts)
    .where(
      and(
        eq(examAttempts.userId, userId),
        eq(examAttempts.status, "in_progress"),
        lt(examAttempts.endsAt, new Date(Date.now() - GRACE_MS)),
      ),
    );
  for (const o of overdue) await finalizeAttempt(o.id, "expired");
}

export async function startAttempt(userId: number, examId: number): Promise<number | null> {
  const [exam] = await db
    .select()
    .from(exams)
    .where(and(eq(exams.id, examId), eq(exams.userId, userId), isNull(exams.deletedAt)));
  if (!exam) return null;

  const findActive = async () => {
    const [a] = await db
      .select()
      .from(examAttempts)
      .where(and(eq(examAttempts.examId, examId), eq(examAttempts.status, "in_progress")));
    return a;
  };
  const existing = await findActive();
  if (existing) {
    if (Date.now() <= existing.endsAt.getTime() + GRACE_MS) return existing.id;
    await finalizeAttempt(existing.id, "expired");
  }
  const now = new Date();
  const [created] = await db
    .insert(examAttempts)
    .values({
      examId,
      userId,
      startedAt: now,
      endsAt: new Date(now.getTime() + exam.durationMinutes * 60_000),
    })
    .onConflictDoNothing()
    .returning({ id: examAttempts.id });
  if (created) return created.id;
  return (await findActive())?.id ?? null;
}

export type AnswerResult = { ok: true } | { ok: false; code: "closed" | "invalid" };

async function assertOpenAttempt(userId: number, attemptId: number) {
  const a = await getAttempt(userId, attemptId);
  if (!a || a.status !== "in_progress") return null;
  return a;
}

export async function saveAnswer(
  userId: number,
  attemptId: number,
  examQuestionId: number,
  position: number | null,
): Promise<AnswerResult> {
  const a = await assertOpenAttempt(userId, attemptId);
  if (!a) return { ok: false, code: "closed" };
  const [q] = await db
    .select({ snapshot: examQuestions.snapshot })
    .from(examQuestions)
    .where(and(eq(examQuestions.id, examQuestionId), eq(examQuestions.examId, a.examId)));
  if (!q) return { ok: false, code: "invalid" };
  if (position !== null && !q.snapshot.options.some((o) => o.position === position))
    return { ok: false, code: "invalid" };

  await db
    .insert(userAnswers)
    .values({
      attemptId,
      examQuestionId,
      selectedPosition: position,
      answeredAt: position === null ? null : new Date(),
    })
    .onConflictDoUpdate({
      target: [userAnswers.attemptId, userAnswers.examQuestionId],
      set: { selectedPosition: position, answeredAt: position === null ? null : new Date() },
    });
  return { ok: true };
}

export async function setMarked(
  userId: number,
  attemptId: number,
  examQuestionId: number,
  marked: boolean,
): Promise<AnswerResult> {
  const a = await assertOpenAttempt(userId, attemptId);
  if (!a) return { ok: false, code: "closed" };
  const [q] = await db
    .select({ id: examQuestions.id })
    .from(examQuestions)
    .where(and(eq(examQuestions.id, examQuestionId), eq(examQuestions.examId, a.examId)));
  if (!q) return { ok: false, code: "invalid" };
  await db
    .insert(userAnswers)
    .values({ attemptId, examQuestionId, isMarked: marked })
    .onConflictDoUpdate({
      target: [userAnswers.attemptId, userAnswers.examQuestionId],
      set: { isMarked: marked },
    });
  return { ok: true };
}

/** Idempotent: a second submission simply reports the existing final state. */
export async function submitAttempt(userId: number, attemptId: number) {
  const a = await getAttempt(userId, attemptId);
  if (!a) return { ok: false as const };
  if (a.status === "in_progress") {
    await finalizeAttempt(a.id, Date.now() > a.endsAt.getTime() + GRACE_MS ? "expired" : "submitted");
  }
  return { ok: true as const };
}

/* ------------------------------------------------------------------ */
/* Read models                                                         */
/* ------------------------------------------------------------------ */
export async function loadExamForTaking(userId: number, attemptId: number) {
  const attempt = await getAttempt(userId, attemptId);
  if (!attempt) return null;
  if (attempt.status !== "in_progress") return { attempt, finished: true as const };

  const [exam] = await db.select({ title: exams.title }).from(exams).where(eq(exams.id, attempt.examId));
  const qs = await db
    .select({
      id: examQuestions.id,
      position: examQuestions.position,
      subjectName: examQuestions.subjectName,
      snapshot: examQuestions.snapshot,
    })
    .from(examQuestions)
    .where(eq(examQuestions.examId, attempt.examId))
    .orderBy(asc(examQuestions.position));
  const ans = await db.select().from(userAnswers).where(eq(userAnswers.attemptId, attemptId));

  return {
    finished: false as const,
    attempt,
    title: exam.title,
    serverNow: Date.now(),
    // NOTE: correct answers and explanations are intentionally NOT sent to the client.
    questions: qs.map((q) => ({
      id: q.id,
      position: q.position,
      subjectName: q.subjectName,
      text: q.snapshot.text,
      imageId: q.snapshot.imageId,
      options: q.snapshot.options,
    })),
    answers: Object.fromEntries(
      ans.map((a) => [a.examQuestionId, { selected: a.selectedPosition, marked: a.isMarked }]),
    ) as Record<number, { selected: number | null; marked: boolean }>,
  };
}

export type StatRow = { name: string; total: number; correct: number; wrong: number; unanswered: number };

export async function getResult(userId: number, attemptId: number) {
  const attempt = await getAttempt(userId, attemptId);
  if (!attempt || attempt.status === "in_progress") return null;
  const [exam] = await db.select().from(exams).where(eq(exams.id, attempt.examId));
  const rows = await db
    .select({
      id: examQuestions.id,
      position: examQuestions.position,
      questionId: examQuestions.questionId,
      subjectName: examQuestions.subjectName,
      topicName: examQuestions.topicName,
      snapshot: examQuestions.snapshot,
      selected: userAnswers.selectedPosition,
      isMarked: userAnswers.isMarked,
    })
    .from(examQuestions)
    .leftJoin(
      userAnswers,
      and(eq(userAnswers.examQuestionId, examQuestions.id), eq(userAnswers.attemptId, attemptId)),
    )
    .where(eq(examQuestions.examId, attempt.examId))
    .orderBy(asc(examQuestions.position));

  const bySubject = new Map<string, StatRow>();
  const byTopic = new Map<string, StatRow>();
  const bump = (map: Map<string, StatRow>, name: string, sel: number | null, correct: number) => {
    const s = map.get(name) ?? { name, total: 0, correct: 0, wrong: 0, unanswered: 0 };
    s.total++;
    if (sel === null) s.unanswered++;
    else if (sel === correct) s.correct++;
    else s.wrong++;
    map.set(name, s);
  };
  for (const r of rows) {
    const sel = r.selected ?? null;
    bump(bySubject, r.subjectName, sel, r.snapshot.correctPosition);
    if (r.topicName) bump(byTopic, `${r.subjectName} ‹ ${r.topicName}`, sel, r.snapshot.correctPosition);
  }
  return {
    attempt,
    exam,
    rows: rows.map((r) => ({ ...r, selected: r.selected ?? null, isMarked: r.isMarked ?? false })),
    bySubject: [...bySubject.values()],
    byTopic: [...byTopic.values()],
  };
}

export async function listExams(userId: number) {
  const list = await db
    .select()
    .from(exams)
    .where(and(eq(exams.userId, userId), isNull(exams.deletedAt)))
    .orderBy(desc(exams.createdAt))
    .limit(100);
  if (!list.length) return [];
  const attempts = await db
    .select()
    .from(examAttempts)
    .where(inArray(examAttempts.examId, list.map((e) => e.id)))
    .orderBy(desc(examAttempts.startedAt));
  return list.map((e) => {
    const mine = attempts.filter((a) => a.examId === e.id);
    return {
      ...e,
      attempts: mine,
      active: mine.find((a) => a.status === "in_progress") ?? null,
      lastFinished: mine.find((a) => a.status !== "in_progress") ?? null,
    };
  });
}

export async function getExamDetail(userId: number, examId: number) {
  const [exam] = await db
    .select()
    .from(exams)
    .where(and(eq(exams.id, examId), eq(exams.userId, userId), isNull(exams.deletedAt)));
  if (!exam) return null;
  await expireOverdueAttempts(userId);
  const attempts = await db
    .select()
    .from(examAttempts)
    .where(eq(examAttempts.examId, examId))
    .orderBy(desc(examAttempts.startedAt));
  const subjectNames = await db
    .selectDistinct({ name: examQuestions.subjectName })
    .from(examQuestions)
    .where(eq(examQuestions.examId, examId));
  return { exam, attempts, subjectNames: subjectNames.map((s) => s.name) };
}
