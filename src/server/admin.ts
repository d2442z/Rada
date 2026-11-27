import "server-only";
import { and, desc, eq, ilike, isNull, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { auditLogs, examAttempts, examQuestions, exams, questions, users } from "@/db/schema";

export const ADMIN_PAGE_SIZE = 15;

export async function getAdminStats() {
  const [[u], [q], [e], [a], top, logs] = await Promise.all([
    db.select({ n: sql<number>`count(*)::int` }).from(users).where(isNull(users.deletedAt)),
    db
      .select({
        total: sql<number>`count(*)::int`,
        published: sql<number>`count(*) filter (where ${questions.status} = 'published')::int`,
      })
      .from(questions)
      .where(isNull(questions.deletedAt)),
    db.select({ n: sql<number>`count(*)::int` }).from(exams),
    db
      .select({
        n: sql<number>`count(*)::int`,
        finished: sql<number>`count(*) filter (where ${examAttempts.status} <> 'in_progress')::int`,
      })
      .from(examAttempts),
    db
      .select({ name: examQuestions.subjectName, n: sql<number>`count(*)::int` })
      .from(examQuestions)
      .groupBy(examQuestions.subjectName)
      .orderBy(desc(sql`count(*)`))
      .limit(6),
    db
      .select({
        id: auditLogs.id,
        action: auditLogs.action,
        entity: auditLogs.entity,
        entityId: auditLogs.entityId,
        at: auditLogs.createdAt,
        userName: users.fullName,
      })
      .from(auditLogs)
      .leftJoin(users, eq(users.id, auditLogs.userId))
      .orderBy(desc(auditLogs.createdAt))
      .limit(10),
  ]);
  return {
    users: u.n,
    questions: q.total,
    published: q.published,
    exams: e.n,
    attempts: a.n,
    finishedAttempts: a.finished,
    topSubjects: top,
    logs,
  };
}

export async function listUsers(search: string | undefined, page: number) {
  const c: (SQL | undefined)[] = [isNull(users.deletedAt)];
  if (search) {
    const term = `%${search.replace(/[\\%_]/g, "\\$&")}%`;
    c.push(or(ilike(users.fullName, term), ilike(users.email, term), ilike(users.phone, term)));
  }
  const where = and(...c);
  const [items, [{ total }]] = await Promise.all([
    db
      .select({
        id: users.id,
        fullName: users.fullName,
        email: users.email,
        phone: users.phone,
        role: users.role,
        isActive: users.isActive,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(where)
      .orderBy(desc(users.createdAt))
      .limit(ADMIN_PAGE_SIZE)
      .offset((page - 1) * ADMIN_PAGE_SIZE),
    db.select({ total: sql<number>`count(*)::int` }).from(users).where(where),
  ]);
  return { items, total, pageCount: Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE)) };
}
