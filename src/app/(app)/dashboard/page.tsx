import type { Metadata } from "next";
import Link from "next/link";
import { Donut, PerformanceList, ScoreBars } from "@/components/charts";
import { Alert, Badge, Card, EmptyState, LinkButton, PageHeader, StatCard } from "@/components/ui";
import { requireUser } from "@/lib/auth/session";
import { formatDateTime, formatPercentX100, toFa } from "@/lib/fa";
import { getDashboard } from "@/server/dashboard";

export const metadata: Metadata = { title: "داشبورد" };

export default async function DashboardPage() {
  const user = await requireUser();
  const d = await getDashboard(user.id);
  const chartItems = [...d.recent]
    .reverse()
    .map((r) => ({ label: r.title, value: (r.percentage ?? 0) / 100 }));

  return (
    <div className="space-y-6">
      <PageHeader
        title={`خوش آمدید، ${user.fullName}`}
        subtitle="آمار عملکرد شما بر اساس آزمون‌های پایان‌یافته"
        actions={<LinkButton href="/exams/new">آزمون جدید</LinkButton>}
      />

      {d.active.map((a) => (
        <Alert key={a.id} tone="info">
          آزمون «{a.title}» در حال برگزاری است.{" "}
          <Link href={`/attempts/${a.id}`} className="font-medium underline">
            ادامه آزمون
          </Link>
        </Alert>
      ))}

      {d.completed === 0 ? (
        <EmptyState
          title="هنوز آزمونی انجام نداده‌اید"
          hint="با ساخت اولین آزمون اختصاصی، آمار عملکرد شما اینجا نمایش داده می‌شود."
          action={<LinkButton href="/exams/new">ساخت آزمون اختصاصی</LinkButton>}
        />
      ) : (
        <>
          <section aria-label="آمار عملکرد شما" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="تعداد آزمون‌های انجام‌شده" value={toFa(d.completed)} />
            <StatCard label="سؤالات پاسخ‌داده‌شده" value={toFa(d.answered)} tone="slate" />
            <StatCard label="میانگین درصد آزمون‌ها" value={formatPercentX100(d.averageX100)} tone="green" />
            <StatCard
              label="پاسخ صحیح / نادرست"
              value={
                <span>
                  {toFa(d.correct)} <span className="text-slate-400">/</span>{" "}
                  <span className="text-red-600">{toFa(d.wrong)}</span>
                </span>
              }
              tone="green"
            />
          </section>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <h2 className="mb-4 font-bold text-navy-900">آمار پاسخ‌ها</h2>
              <Donut
                parts={[
                  { label: "پاسخ صحیح", value: d.correct, color: "#10b981" },
                  { label: "پاسخ نادرست", value: d.wrong, color: "#ef4444" },
                  { label: "بدون پاسخ", value: d.unanswered, color: "#94a3b8" },
                ]}
              />
            </Card>
            <Card>
              <h2 className="mb-4 font-bold text-navy-900">درصد آخرین آزمون‌ها</h2>
              <ScoreBars items={chartItems} />
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <h2 className="mb-4 font-bold text-navy-900">عملکرد در دروس</h2>
              <PerformanceList rows={d.bySubject} />
            </Card>
            <Card>
              <h2 className="mb-4 font-bold text-navy-900">عملکرد در مباحث</h2>
              {d.byTopic.length ? (
                <PerformanceList rows={d.byTopic} />
              ) : (
                <p className="text-sm text-slate-500">موردی برای نمایش وجود ندارد</p>
              )}
            </Card>
          </div>

          <Card>
            <h2 className="mb-4 font-bold text-navy-900">آخرین فعالیت‌ها</h2>
            <ul className="divide-y divide-slate-100">
              {d.recent.slice(0, 6).map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <div>
                    <p className="font-medium text-navy-900">{r.title}</p>
                    <p className="text-xs text-slate-500">{formatDateTime(r.at)}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge tone={(r.percentage ?? 0) >= 5000 ? "green" : "amber"}>{formatPercentX100(r.percentage)}</Badge>
                    <span className="text-sm text-slate-500">
                      {toFa(r.correct)} از {toFa(r.total)}
                    </span>
                    <Link href={`/attempts/${r.id}/result`} className="text-sm text-blue-700 hover:underline">
                      نتیجه آزمون
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        </>
      )}
    </div>
  );
}
