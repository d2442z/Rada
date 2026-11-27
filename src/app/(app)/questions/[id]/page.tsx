import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { bookmarks } from "@/db/schema";
import { BookmarkButton } from "@/components/bookmark-button";
import { PracticeQuestion } from "@/components/practice-question";
import { RichText } from "@/components/rich-text";
import { Badge, Card } from "@/components/ui";
import { requireUser } from "@/lib/auth/session";
import { DIFFICULTY_LABELS, EXAM_TYPE_LABELS, toFa } from "@/lib/fa";
import { getQuestionDetail } from "@/server/questions";

export const metadata: Metadata = { title: "مشاهده سؤال" };

export default async function QuestionPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const qid = Number(id);
  if (!Number.isInteger(qid) || qid <= 0) notFound();
  const q = await getQuestionDetail(qid, true);
  if (!q) notFound();
  const [bm] = await db
    .select({ q: bookmarks.questionId })
    .from(bookmarks)
    .where(and(eq(bookmarks.userId, user.id), eq(bookmarks.questionId, qid)));
  const correct = q.options.find((o) => o.isCorrect)?.position ?? 1;

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Link href="/questions" className="text-sm text-blue-700 hover:underline">
        ← بازگشت به بانک سؤالات
      </Link>
      <Card>
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <Badge tone="blue">{q.fieldName}</Badge>
          {q.groupName && <Badge>{q.groupName}</Badge>}
          <Badge tone="blue">{q.subjectName}</Badge>
          {q.topicName && <Badge>{q.topicName}</Badge>}
          <Badge tone={q.difficulty === "easy" ? "green" : q.difficulty === "hard" ? "red" : "amber"}>
            {DIFFICULTY_LABELS[q.difficulty]}
          </Badge>
          <Badge>{EXAM_TYPE_LABELS[q.examType]}</Badge>
          {q.year && <Badge>{`سال ${toFa(String(q.year))}${q.number ? ` — سؤال ${toFa(q.number)}` : ""}`}</Badge>}
        </div>
        <div className="mb-5 text-lg leading-9 text-slate-900">
          <RichText text={q.text} />
        </div>
        {q.imageId && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`/api/media/${q.imageId}`} alt="تصویر سؤال" className="mb-5 max-h-96 rounded-lg border border-slate-200" />
        )}
        <PracticeQuestion
          options={q.options.map((o) => ({ position: o.position, content: <RichText text={o.text} /> }))}
          correctPosition={correct}
          explanation={q.explanation ? <RichText text={q.explanation} /> : null}
        />
        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
          {q.source ? <span className="text-sm text-slate-500">منبع: {q.source}</span> : <span />}
          <BookmarkButton questionId={q.id} initial={Boolean(bm)} />
        </div>
      </Card>
    </div>
  );
}
