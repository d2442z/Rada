import type { Metadata } from "next";
import { ExamBuilder } from "@/components/exam-builder";
import { PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/auth/session";
import { getAvailableYears } from "@/server/questions";
import { getStructure } from "@/server/structure";

export const metadata: Metadata = { title: "ساخت آزمون اختصاصی" };

export default async function NewExamPage() {
  await requireUser();
  const [structure, years] = await Promise.all([getStructure(), getAvailableYears()]);
  return (
    <div className="max-w-3xl">
      <PageHeader title="ساخت آزمون اختصاصی" subtitle="آزمون خود را بر اساس درس‌ها، مباحث و سطح دشواری دلخواه تولید کنید." />
      <ExamBuilder structure={structure} years={years} />
    </div>
  );
}
