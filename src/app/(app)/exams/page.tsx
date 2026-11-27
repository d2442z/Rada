import type { Metadata } from "next";
import Link from "next/link";
import { startExamAction } from "@/app/actions/exams";
import { Badge, Button, Card, EmptyState, LinkButton, PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/auth/session";
import { formatDateTime, formatPercentX100, toFa } from "@/lib/fa";
import { expireOverdueAttempts, listExams } from "@/server/exams";

export const metadata: Metadata = { title: "آزمون‌های من" };

export default async function ExamsPage() {
  const user = await requireUser();
  await expireOverdueAttempts(user.id);
  const list = await listExams(user.id);

  return (
    <div className="space-y-5">
      <PageHeader
        title="آزمون‌های من"
        subtitle="آزمون‌هایی که تا کنون ساخته‌اید"
        actions={<LinkButton href="/exams/new">آزمون جدید</LinkButton>}
      />
      {list.length === 0 ? (
        <EmptyState
          title="هنوز آزمونی نساخته‌اید"
          hint="اولین آزمون اختصاصی خود را بسازید."
          action={<LinkButton href="/exams/new">ساخت آزمون اختصاصی</LinkButton>}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {list.map((e) => (
            <Card key={e.id} className="animate-fade-up flex flex-col">
              <div className="flex items-start justify-between gap-2">
                <Link href={`/exams/${e.id}`} className="font-bold text-navy-900 hover:underline">
                  {e.title}
                </Link>
                {e.active ? (
                  <Badge tone="amber">در حال برگزاری</Badge>
                ) : e.lastFinished ? (
                  <Badge tone="green">{formatPercentX100(e.lastFinished.percentage)}</Badge>
                ) : (
                  <Badge>شروع‌نشده</Badge>
                )}
              </div>
              <p className="mt-2 text-sm text-slate-500">
                {toFa(e.questionCount)} سؤال · {toFa(e.durationMinutes)} دقیقه · {formatDateTime(e.createdAt)}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {e.active ? (
                  <LinkButton href={`/attempts/${e.active.id}`}>ادامه آزمون</LinkButton>
                ) : (
                  <form action={startExamAction.bind(null, e.id)}>
                    <Button type="submit">{e.lastFinished ? "آزمون مجدد" : "شروع آزمون"}</Button>
                  </form>
                )}
                {e.lastFinished && (
                  <LinkButton href={`/attempts/${e.lastFinished.id}/result`} variant="secondary">
                    نتیجه آزمون
                  </LinkButton>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
