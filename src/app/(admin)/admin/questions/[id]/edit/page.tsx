import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { QuestionForm } from "@/components/question-form";
import { PageHeader } from "@/components/ui";
import { requireAdmin } from "@/lib/auth/session";
import { getQuestionDetail } from "@/server/questions";
import { getStructure } from "@/server/structure";

export const metadata: Metadata = { title: "ویرایش سؤال" };

export default async function EditQuestionPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const qid = Number(id);
  if (!Number.isInteger(qid) || qid <= 0) notFound();
  const [q, structure] = await Promise.all([getQuestionDetail(qid, false), getStructure()]);
  if (!q) notFound();
  return (
    <div className="max-w-3xl">
      <PageHeader title={`ویرایش سؤال ${qid.toLocaleString("fa-IR")}`} subtitle="تغییر سؤال روی آزمون‌های ساخته‌شده قبلی تأثیری ندارد." />
      <QuestionForm
        structure={structure}
        init={{
          id: q.id,
          fieldId: q.fieldId,
          examGroupId: q.examGroupId,
          subjectId: q.subjectId,
          topicId: q.topicId,
          year: q.year,
          number: q.number,
          examType: q.examType,
          difficulty: q.difficulty,
          text: q.text,
          source: q.source,
          status: q.status,
          options: q.options.map((o) => o.text),
          correct: q.options.find((o) => o.isCorrect)?.position ?? 1,
          explanation: q.explanation,
          imageId: q.imageId,
        }}
      />
    </div>
  );
}
