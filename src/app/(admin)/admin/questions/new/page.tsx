import type { Metadata } from "next";
import { QuestionForm } from "@/components/question-form";
import { PageHeader } from "@/components/ui";
import { requireAdmin } from "@/lib/auth/session";
import { getStructure } from "@/server/structure";

export const metadata: Metadata = { title: "افزودن سؤال جدید" };

export default async function NewQuestionPage() {
  await requireAdmin();
  const structure = await getStructure();
  return (
    <div className="max-w-3xl">
      <PageHeader title="افزودن سؤال جدید" />
      <QuestionForm structure={structure} init={{}} />
    </div>
  );
}
