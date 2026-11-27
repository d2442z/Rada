import "server-only";
import { and, desc, eq, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import { examAttempts, exams } from "@/db/schema";
import { expireOverdueAttempts } from "@/server/exams";

type Row = { name: string; total: number; correct: number; wrong: number; unanswered: number };

async function breakdown(userId: number, column: "subject_name" | "topic_name"): Promise<Row[]> {
  const col = sql.raw(`eq.${column}`);
  const res = await db.execute(sql`
    select ${col} as name,
           count(*)::int as total,
           count(*) filter (where ua.is_correct = true)::int as correct,
           count(*) filter (where ua.is_correct = false)::int as wrong,
           count(*) filter (where ua.selected_position is null)::int as unanswered
    from exam_attempts a
    join exam_questions eq on eq.exam_id = a.exam_id
    left join user_answers ua on ua.attempt_id = a.id and ua.exam_question_id = eq.id
    where a.user_id = ${userId} and a.status <> 'in_progress' and ${col} is not null
    group by ${col}
    order by count(*) desc
    limit 12
  `);
  return res.rows as unknown as Row[];
}

export async function getDashboard(userId: number) {
  await expireOverdueAttempts(userId);
  const finished = and(eq(examAttempts.userId, userId), ne(examAttempts.status, "in_progress"));

  const [[totals], recent, active, bySubject, byTopic] = await Promise.all([
    db
      .select({
        completed: sql<number>`count(*)::int`,
        avg: sql<number | null>`avg(${examAttempts.percentage})::float`,
        correct: sql<number>`coalesce(sum(${examAttempts.correctCount}), 0)::int`,
        wrong: sql<number>`coalesce(sum(${examAttempts.wrongCount}), 0)::int`,
        unanswered: sql<number>`coalesce(sum(${examAttempts.unansweredCount}), 0)::int`,
      })
      .from(examAttempts)
      .where(finished),
    db
      .select({
        id: examAttempts.id,
        title: exams.title,
        status: examAttempts.status,
        percentage: examAttempts.percentage,
        correct: examAttempts.correctCount,
        total: examAttempts.totalCount,
        at: examAttempts.submittedAt,
      })
      .from(examAttempts)
      .innerJoin(exams, eq(exams.id, examAttempts.examId))
      .where(finished)
      .orderBy(desc(examAttempts.submittedAt))
      .limit(10),
    db
      .select({ id: examAttempts.id, title: exams.title, endsAt: examAttempts.endsAt })
      .from(examAttempts)
      .innerJoin(exams, eq(exams.id, examAttempts.examId))
      .where(and(eq(examAttempts.userId, userId), eq(examAttempts.status, "in_progress"))),
    breakdown(userId, "subject_name"),
    breakdown(userId, "topic_name"),
  ]);

  return {
    completed: totals.completed,
    averageX100: totals.avg === null ? null : Math.round(totals.avg),
    correct: totals.correct,
    wrong: totals.wrong,
    unanswered: totals.unanswered,
    answered: totals.correct + totals.wrong,
    recent,
    active,
    bySubject,
    byTopic,
  };
}
