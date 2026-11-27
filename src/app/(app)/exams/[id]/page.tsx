import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { startExamAction } from "@/app/actions/exams";
import { Badge, Button, Card, LinkButton, PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/auth/session";
import { DIFFICULTY_LABELS, EXAM_TYPE_LABELS, STATUS_LABELS, formatDateTime, formatPercentX100, toFa } from "@/lib/fa";
import { getExamDetail } from "@/server/exams";

export const metadata: Metadata = { title: "جزئیات آزمون" };

export default async function ExamDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const examId = Number(id);
  if (!Number.isInteger(examId) || examId <= 0) notFound();
  const data = await getExamDetail(user.id, examId);
  if (!data) notFound();
  const { exam, attempts, subjectNames } = data;
  const active = attempts.find((a) => a.status === "in_progress");
  const neg = exam.settings.negativeMarking;

  return (
    <div className="max-w-3xl space-y-5">
      <PageHeader
        title={exam.title}
        subtitle={`ساخته‌شده در ${formatDateTime(exam.createdAt)}`}
        actions={
          active ? (
            <LinkButton href={`/attempts/${active.id}`}>ادامه آزمون</LinkButton>
          ) : (
            <form action={startExamAction.bind(null, exam.id)}>
              <Button type="submit">{attempts.length ? "آزمون مجدد" : "شروع آزمون"}</Button>
            </form>
          )
        }
      />
      <Card>
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-slate-500">تعداد سؤالات</dt>
            <dd className="font-medium">{toFa(exam.questionCount)}</dd>
          </div>
          <div>
            <dt className="text-slate-500">مدت زمان آزمون</dt>
            <dd className="font-medium">{toFa(exam.durationMinutes)} دقیقه</dd>
          </div>
          <div>
            <dt className="text-slate-500">نمره منفی</dt>
            <dd className="font-medium">{neg ? `هر ${toFa(Math.round(1 / neg))} پاسخ غلط، یک پاسخ صحیح` : "ندارد"}</dd>
          </div>
          <div>
            <dt className="text-slate-500">سطح دشواری</dt>
            <dd className="font-medium">
              {exam.filters.difficulties.length ? exam.filters.difficulties.map((d) => DIFFICULTY_LABELS[d]).join("، ") : "همه سطوح"}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">نوع آزمون</dt>
            <dd className="font-medium">
              {exam.filters.examTypes.length ? exam.filters.examTypes.map((d) => EXAM_TYPE_LABELS[d]).join("، ") : "همه انواع"}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">سال‌ها</dt>
            <dd className="font-medium">
              {exam.filters.years.length ? exam.filters.years.map((y) => toFa(String(y))).join("، ") : "همه سال‌ها"}
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="mb-1 text-slate-500">دروس</dt>
            <dd className="flex flex-wrap gap-1.5">
              {subjectNames.map((s) => (
                <Badge key={s} tone="blue">
                  {s}
                </Badge>
              ))}
            </dd>
          </div>
        </dl>
      </Card>
      <Card>
        <h2 className="mb-3 font-bold text-navy-900">سابقه شرکت در آزمون</h2>
        {attempts.length === 0 ? (
          <p className="text-sm text-slate-500">موردی برای نمایش وجود ندارد</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {attempts.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                <span>{formatDateTime(a.startedAt)}</span>
                <Badge tone={a.status === "in_progress" ? "amber" : "green"}>{STATUS_LABELS[a.status]}</Badge>
                {a.status === "in_progress" ? (
                  <Link href={`/attempts/${a.id}`} className="text-blue-700 hover:underline">
                    ادامه آزمون
                  </Link>
                ) : (
                  <>
                    <span className="font-medium">{formatPercentX100(a.percentage)}</span>
                    <Link href={`/attempts/${a.id}/result`} className="text-blue-700 hover:underline">
                      نتیجه آزمون
                    </Link>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
