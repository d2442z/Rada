import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { db, pool } from "@/db";
import { examAttempts, fields, questionOptions, questions, users, userAnswers, examQuestions } from "@/db/schema";
import { hashPassword } from "@/lib/auth/password";
import {
  countAvailable,
  createExam,
  getAttempt,
  getResult,
  loadExamForTaking,
  saveAnswer,
  startAttempt,
  submitAttempt,
} from "@/server/exams";
import { searchQuestions } from "@/server/questions";
import { seedIfEmpty } from "@/db/seed";

/**
 * Integration tests against the real PostgreSQL database (uses the seeded bank).
 * A throw-away candidate is created and removed afterwards.
 */
let userId = 0;
let otherUserId = 0;
let fieldId = 0;

beforeAll(async () => {
  await seedIfEmpty();
  const mk = async (email: string) =>
    (
      await db
        .insert(users)
        .values({ fullName: "کاربر آزمایشی", email, passwordHash: await hashPassword("Test1234x") })
        .returning({ id: users.id })
    )[0].id;
  const stamp = Date.now();
  userId = await mk(`t1-${stamp}@test.local`);
  otherUserId = await mk(`t2-${stamp}@test.local`);
  const [f] = await db.select().from(fields).where(eq(fields.name, "مهندسی کامپیوتر"));
  fieldId = f.id;
});

afterAll(async () => {
  await db.delete(users).where(eq(users.id, userId));
  await db.delete(users).where(eq(users.id, otherUserId));
  await pool.end();
});

const filters = () => ({ fieldId, subjectIds: [], topicIds: [], years: [], examTypes: [], difficulties: [] });
const settings = { negativeMarking: 0, coefficients: {} };

describe("question search", () => {
  it("filters, paginates and counts on the server", async () => {
    const all = await searchQuestions({ fieldId, page: 1 }, null);
    expect(all.total).toBeGreaterThan(10);
    expect(all.items.length).toBeLessThanOrEqual(all.pageSize);
    const easy = await searchQuestions({ fieldId, difficulty: "easy" }, null);
    expect(easy.items.every((q) => q.difficulty === "easy")).toBe(true);
    const kw = await searchQuestions({ q: "گراف" }, null);
    expect(kw.total).toBeGreaterThan(0);
    const none = await searchQuestions({ q: "zzzz-no-such-text" }, null);
    expect(none.total).toBe(0);
  });
});

describe("exam generation", () => {
  it("rejects when there are not enough questions", async () => {
    const res = await createExam(userId, { title: "x", filters: filters(), count: 5000, durationMinutes: 10, settings });
    expect(res.ok).toBe(false);
  });

  it("creates an exam without duplicate questions and with snapshots", async () => {
    const available = await countAvailable(filters());
    const n = Math.min(12, available);
    const res = await createExam(userId, { title: "آزمون تست", filters: filters(), count: n, durationMinutes: 10, settings });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const qs = await db.select().from(examQuestions).where(eq(examQuestions.examId, res.examId));
    expect(qs.length).toBe(n);
    expect(new Set(qs.map((q) => q.questionId)).size).toBe(n);
    for (const q of qs) {
      expect(q.snapshot.options.length).toBeGreaterThanOrEqual(2);
      expect(q.snapshot.correctPosition).toBeGreaterThan(0);
    }
  });
});

describe("attempt lifecycle", () => {
  it("saves answers, restores state, grades correctly and blocks duplicate submission", async () => {
    const created = await createExam(userId, { title: "چرخه", filters: filters(), count: 4, durationMinutes: 10, settings });
    if (!created.ok) throw new Error("exam not created");
    const attemptId = (await startAttempt(userId, created.examId))!;
    expect(attemptId).toBeGreaterThan(0);
    // Starting again returns the same active attempt
    expect(await startAttempt(userId, created.examId)).toBe(attemptId);

    const loaded = await loadExamForTaking(userId, attemptId);
    if (!loaded || loaded.finished) throw new Error("not loaded");
    // The correct answers are never sent to the client
    expect(JSON.stringify(loaded.questions)).not.toContain("correctPosition");

    const rows = await db.select().from(examQuestions).where(eq(examQuestions.examId, created.examId));
    const [q1, q2, q3] = rows;
    // q1 correct, q2 wrong, q3 changed from wrong to correct, q4 unanswered
    expect((await saveAnswer(userId, attemptId, q1.id, q1.snapshot.correctPosition)).ok).toBe(true);
    const wrongPos = q2.snapshot.options.find((o) => o.position !== q2.snapshot.correctPosition)!.position;
    expect((await saveAnswer(userId, attemptId, q2.id, wrongPos)).ok).toBe(true);
    await saveAnswer(userId, attemptId, q3.id, q3.snapshot.options.find((o) => o.position !== q3.snapshot.correctPosition)!.position);
    await saveAnswer(userId, attemptId, q3.id, q3.snapshot.correctPosition);
    // Invalid option position rejected
    expect((await saveAnswer(userId, attemptId, q1.id, 99)).ok).toBe(false);
    // Another user cannot touch this attempt
    expect((await saveAnswer(otherUserId, attemptId, q1.id, 1)).ok).toBe(false);

    // Refresh: state is restored from the database
    const restored = await loadExamForTaking(userId, attemptId);
    if (!restored || restored.finished) throw new Error("not restored");
    expect(restored.answers[q1.id].selected).toBe(q1.snapshot.correctPosition);
    expect(restored.answers[q3.id].selected).toBe(q3.snapshot.correctPosition);

    expect((await submitAttempt(userId, attemptId)).ok).toBe(true);
    expect((await submitAttempt(userId, attemptId)).ok).toBe(true); // idempotent
    const a = await getAttempt(userId, attemptId);
    expect(a).toMatchObject({ status: "submitted", correctCount: 2, wrongCount: 1, unansweredCount: 1, totalCount: 4 });
    expect(a!.percentage).toBe(5000);

    // No more changes after submission
    expect((await saveAnswer(userId, attemptId, q1.id, null)).ok).toBe(false);

    // Result page data + per-user isolation
    const res = await getResult(userId, attemptId);
    expect(res?.bySubject.reduce((s, r) => s + r.total, 0)).toBe(4);
    expect(await getResult(otherUserId, attemptId)).toBeNull();
  });

  it("edits to the question bank do not change completed exams (snapshots)", async () => {
    const created = await createExam(userId, { title: "snapshot", filters: filters(), count: 2, durationMinutes: 10, settings });
    if (!created.ok) throw new Error("exam not created");
    const attemptId = (await startAttempt(userId, created.examId))!;
    const [eq1] = await db.select().from(examQuestions).where(eq(examQuestions.examId, created.examId)).limit(1);
    await saveAnswer(userId, attemptId, eq1.id, eq1.snapshot.correctPosition);

    // Admin flips the answer key in the live question bank (then we restore it)
    const opts = await db.select().from(questionOptions).where(eq(questionOptions.questionId, eq1.questionId!));
    await db.update(questionOptions).set({ isCorrect: false }).where(eq(questionOptions.questionId, eq1.questionId!));
    try {
      await submitAttempt(userId, attemptId);
      const ans = await db
        .select()
        .from(userAnswers)
        .where(and(eq(userAnswers.attemptId, attemptId), eq(userAnswers.examQuestionId, eq1.id)));
      expect(ans[0].isCorrect).toBe(true);
    } finally {
      for (const o of opts)
        await db.update(questionOptions).set({ isCorrect: o.isCorrect }).where(eq(questionOptions.id, o.id));
    }
  });

  it("enforces the deadline on the server and auto-expires", async () => {
    const created = await createExam(userId, { title: "expire", filters: filters(), count: 2, durationMinutes: 10, settings });
    if (!created.ok) throw new Error("exam not created");
    const attemptId = (await startAttempt(userId, created.examId))!;
    const [first] = await db.select().from(examQuestions).where(eq(examQuestions.examId, created.examId)).limit(1);
    await saveAnswer(userId, attemptId, first.id, first.snapshot.correctPosition);

    // Simulate the deadline having passed 1 minute ago
    await db.update(examAttempts).set({ endsAt: new Date(Date.now() - 60_000) }).where(eq(examAttempts.id, attemptId));
    const late = await saveAnswer(userId, attemptId, first.id, null);
    expect(late.ok).toBe(false);
    const a = await getAttempt(userId, attemptId);
    expect(a?.status).toBe("expired");
    expect(a?.correctCount).toBe(1); // answers saved before the deadline are graded
  });
});

describe("question counts", () => {
  it("only counts published questions", async () => {
    const before = await countAvailable(filters());
    const [q] = await db.select().from(questions).where(eq(questions.fieldId, fieldId)).limit(1);
    await db.update(questions).set({ status: "draft" }).where(eq(questions.id, q.id));
    try {
      expect(await countAvailable(filters())).toBe(before - 1);
    } finally {
      await db.update(questions).set({ status: "published" }).where(eq(questions.id, q.id));
    }
  });
});
