"use server";

import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { bookmarks, questions } from "@/db/schema";
import { requireUser } from "@/lib/auth/session";

/** Idempotent add/remove. The (userId, questionId) primary key prevents duplicates. */
export async function setBookmarkAction(questionId: number, shouldBookmark: boolean): Promise<{ ok: boolean }> {
  const user = await requireUser();
  if (!Number.isInteger(questionId) || questionId <= 0) return { ok: false };
  if (shouldBookmark) {
    const [q] = await db
      .select({ id: questions.id })
      .from(questions)
      .where(and(eq(questions.id, questionId), eq(questions.status, "published"), isNull(questions.deletedAt)));
    if (!q) return { ok: false };
    await db.insert(bookmarks).values({ userId: user.id, questionId }).onConflictDoNothing();
  } else {
    await db.delete(bookmarks).where(and(eq(bookmarks.userId, user.id), eq(bookmarks.questionId, questionId)));
  }
  revalidatePath("/favorites");
  return { ok: true };
}
