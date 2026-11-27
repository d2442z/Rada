import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ExamRunner } from "@/components/exam-runner";
import { RichText } from "@/components/rich-text";
import { requireUser } from "@/lib/auth/session";
import { loadExamForTaking } from "@/server/exams";

export const metadata: Metadata = { title: "آزمون" };
export const dynamic = "force-dynamic";

export default async function AttemptPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const attemptId = Number(id);
  if (!Number.isInteger(attemptId) || attemptId <= 0) notFound();

  const data = await loadExamForTaking(user.id, attemptId);
  if (!data) notFound();
  if (data.finished) redirect(`/attempts/${attemptId}/result`);

  return (
    <ExamRunner
      attemptId={attemptId}
      title={data.title}
      endsAtMs={data.attempt.endsAt.getTime()}
      serverNowMs={data.serverNow}
      initialAnswers={data.answers}
      questions={data.questions.map((q) => ({
        id: q.id,
        position: q.position,
        subjectName: q.subjectName,
        imageId: q.imageId,
        content: <RichText text={q.text} />,
        options: q.options.map((o) => ({ position: o.position, content: <RichText text={o.text} /> })),
      }))}
    />
  );
}
