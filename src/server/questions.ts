import "server-only";
import { and, asc, desc, eq, ilike, isNull, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import {
  examGroups,
  fields,
  questionExplanations,
  questionOptions,
  questions,
  subjects,
  topics,
} from "@/db/schema";
import { normalizeDigits } from "@/lib/fa";

export const PAGE_SIZE = 10;

export type QuestionQuery = {
  q?: string;
  fieldId?: number;
  groupId?: number;
  subjectId?: number;
  topicId?: number;
  year?: number;
  examType?: string;
  difficulty?: string;
  hasExplanation?: boolean;
  status?: "draft" | "published";
  bookmarkedBy?: number;
  sort?: string;
  page?: number;
};

const num = (v: string | string[] | undefined): number | undefined => {
  const s = Array.isArray(v) ? v[0] : v;
  if (!s) return undefined;
  const n = parseInt(normalizeDigits(s), 10);
  return Number.isFinite(n) && n > 0 ? n : undefined;
};
const str = (v: string | string[] | undefined): string | undefined => {
  const s = Array.isArray(v) ? v[0] : v;
  return s && s.trim() ? s.trim().slice(0, 100) : undefined;
};

/** Safe parser for URL search params -> typed query. */
export function parseQuestionQuery(sp: Record<string, string | string[] | undefined>): QuestionQuery {
  const examType = str(sp.examType);
  const difficulty = str(sp.difficulty);
  const status = str(sp.status);
  return {
    q: str(sp.q),
    fieldId: num(sp.field),
    groupId: num(sp.group),
    subjectId: num(sp.subject),
    topicId: num(sp.topic),
    year: num(sp.year),
    examType: ["official", "mock", "practice"].includes(examType ?? "") ? examType : undefined,
    difficulty: ["easy", "medium", "hard"].includes(difficulty ?? "") ? difficulty : undefined,
    hasExplanation: str(sp.explained) === "1" ? true : undefined,
    status: status === "draft" || status === "published" ? status : undefined,
    sort: str(sp.sort),
    page: num(sp.page) ?? 1,
  };
}

function buildWhere(p: QuestionQuery, publishedOnly: boolean): SQL {
  const c: (SQL | undefined)[] = [isNull(questions.deletedAt)];
  if (publishedOnly) c.push(eq(questions.status, "published"));
  else if (p.status) c.push(eq(questions.status, p.status));
  if (p.fieldId) c.push(eq(questions.fieldId, p.fieldId));
  if (p.groupId) c.push(eq(questions.examGroupId, p.groupId));
  if (p.subjectId) c.push(eq(questions.subjectId, p.subjectId));
  if (p.topicId) c.push(eq(questions.topicId, p.topicId));
  if (p.year) c.push(eq(questions.year, p.year));
  if (p.examType) c.push(eq(questions.examType, p.examType as "official"));
  if (p.difficulty) c.push(eq(questions.difficulty, p.difficulty as "easy"));
  if (p.hasExplanation)
    c.push(sql`exists (select 1 from question_explanations qe where qe.question_id = ${questions.id})`);
  if (p.bookmarkedBy)
    c.push(sql`exists (select 1 from bookmarks bm where bm.question_id = ${questions.id} and bm.user_id = ${p.bookmarkedBy})`);
  if (p.q) {
    const term = `%${p.q.replace(/[\\%_]/g, "\\$&")}%`;
    c.push(or(ilike(questions.text, term), ilike(questions.source, term)));
  }
  return and(...c) as SQL;
}

export async function searchQuestions(p: QuestionQuery, userId: number | null, publishedOnly = true) {
  const page = Math.max(1, p.page ?? 1);
  const where = buildWhere(p, publishedOnly);
  const order =
    p.sort === "year_desc"
      ? [desc(questions.year), desc(questions.id)]
      : p.sort === "year_asc"
        ? [asc(questions.year), asc(questions.id)]
        : p.sort === "difficulty_asc"
          ? [sql`case ${questions.difficulty} when 'easy' then 1 when 'medium' then 2 else 3 end`, desc(questions.id)]
          : p.sort === "difficulty_desc"
            ? [sql`case ${questions.difficulty} when 'easy' then 3 when 'medium' then 2 else 1 end`, desc(questions.id)]
            : [desc(questions.id)];

  const [items, [{ total }]] = await Promise.all([
    db
      .select({
        id: questions.id,
        text: questions.text,
        year: questions.year,
        number: questions.number,
        examType: questions.examType,
        difficulty: questions.difficulty,
        status: questions.status,
        imageId: questions.imageId,
        fieldName: fields.name,
        subjectName: subjects.name,
        topicName: topics.name,
        hasExplanation: sql<boolean>`exists (select 1 from question_explanations qe where qe.question_id = ${questions.id})`,
        bookmarked: userId
          ? sql<boolean>`exists (select 1 from bookmarks b where b.question_id = ${questions.id} and b.user_id = ${userId})`
          : sql<boolean>`false`,
      })
      .from(questions)
      .innerJoin(fields, eq(fields.id, questions.fieldId))
      .innerJoin(subjects, eq(subjects.id, questions.subjectId))
      .leftJoin(topics, eq(topics.id, questions.topicId))
      .where(where)
      .orderBy(...order)
      .limit(PAGE_SIZE)
      .offset((page - 1) * PAGE_SIZE),
    db.select({ total: sql<number>`count(*)::int` }).from(questions).where(where),
  ]);

  return { items, total, page, pageSize: PAGE_SIZE, pageCount: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

export async function getQuestionDetail(id: number, publishedOnly: boolean) {
  const [row] = await db
    .select({
      id: questions.id,
      text: questions.text,
      fieldId: questions.fieldId,
      examGroupId: questions.examGroupId,
      subjectId: questions.subjectId,
      topicId: questions.topicId,
      year: questions.year,
      number: questions.number,
      examType: questions.examType,
      difficulty: questions.difficulty,
      status: questions.status,
      source: questions.source,
      imageId: questions.imageId,
      fieldName: fields.name,
      groupName: examGroups.name,
      subjectName: subjects.name,
      topicName: topics.name,
    })
    .from(questions)
    .innerJoin(fields, eq(fields.id, questions.fieldId))
    .innerJoin(subjects, eq(subjects.id, questions.subjectId))
    .leftJoin(topics, eq(topics.id, questions.topicId))
    .leftJoin(examGroups, eq(examGroups.id, questions.examGroupId))
    .where(
      and(
        eq(questions.id, id),
        isNull(questions.deletedAt),
        publishedOnly ? eq(questions.status, "published") : undefined,
      ),
    )
    .limit(1);
  if (!row) return null;
  const [options, [expl]] = await Promise.all([
    db
      .select({ position: questionOptions.position, text: questionOptions.text, isCorrect: questionOptions.isCorrect })
      .from(questionOptions)
      .where(eq(questionOptions.questionId, id))
      .orderBy(asc(questionOptions.position)),
    db.select({ body: questionExplanations.body }).from(questionExplanations).where(eq(questionExplanations.questionId, id)),
  ]);
  return { ...row, options, explanation: expl?.body ?? null };
}

/** Distinct exam years that have published questions (for filter dropdowns). */
export async function getAvailableYears(publishedOnly = true): Promise<number[]> {
  const rows = await db
    .selectDistinct({ year: questions.year })
    .from(questions)
    .where(and(isNull(questions.deletedAt), publishedOnly ? eq(questions.status, "published") : undefined))
    .orderBy(desc(questions.year));
  return rows.map((r) => r.year).filter((y): y is number => y !== null);
}
