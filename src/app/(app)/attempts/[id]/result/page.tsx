import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { bookmarks } from "@/db/schema";
import { BookmarkButton } from "@/components/bookmark-button";
import { Donut, PerformanceList } from "@/components/charts";
import { RichText } from "@/components/rich-text";
import { Badge, Card, LinkButton, PageHeader, StatCard, cn } from "@/components/ui";
import { requireUser } from "@/lib/auth/session";
import { DIFFICULTY_LABELS, STATUS_LABELS, formatDateTime, formatDuration, formatPercent, formatPercentX100, toFa } from "@/lib/fa";
import { getAttempt, getResult } from "@/server/exams";

export const metadata: Metadata = { title: "نتیجه آزمون" };

type Filter = "all" | "correct" | "wrong" | "unanswered";

export default async function ResultPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ filter?: string }>;
}) {
  const user = await requireUser();
  const { id } = await params;
  const { filter: f } = await searchParams;
  const attemptId = Number(id);
  if (!Number.isInteger(attemptId) || attemptId <= 0) notFound();

  const attempt = await getAttempt(user.id, attemptId);
  if (!attempt) notFound();
  if (attempt.status === "in_progress") redirect(`/attempts/${attemptId}`);
  const res = await getResult(user.id, attemptId);
  if (!res) notFound();

  const filter: Filter = (["correct", "wrong", "unanswered"] as const).includes(f as "correct") ? (f as Filter) : "all";
  const qIds = res.rows.map((r) => r.questionId).filter((x): x is number => x !== null);
  const bm = qIds.length
    ? await db
        .select({ q: bookmarks.questionId })
        .from(bookmarks)
        .where(and(eq(bookmarks.userId, user.id), inArray(bookmarks.questionId, qIds)))
    : [];
  const bmSet = new Set(bm.map((b) => b.q));

  const a = res.attempt;
  const total = a.totalCount ?? 0;
  const answered = (a.correctCount ?? 0) + (a.wrongCount ?? 0);
  const durationSec = a.submittedAt ? (a.submittedAt.getTime() - a.startedAt.getTime()) / 1000 : 0;

  const rows = res.rows.filter((r) => {
    const st = r.selected === null ? "unanswered" : r.selected === r.snapshot.correctPosition ? "correct" : "wrong";
    return filter === "all" || st === filter;
  });
  const tabs: { key: Filter; label: string }[] = [
    { key: "all", label: "همه" },
    { key: "correct", label: "پاسخ‌های صحیح" },
    { key: "wrong", label: "پاسخ‌های نادرست" },
    { key: "unanswered", label: "سؤالات بدون پاسخ" },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="نتیجه آزمون"
        subtitle={`${res.exam.title} — ${formatDateTime(a.submittedAt)} (${STATUS_LABELS[a.status]})`}
        actions={
          <>
            <LinkButton href="/dashboard" variant="secondary">
              بازگشت به داشبورد
            </LinkButton>
            <LinkButton href={`/exams/${res.exam.id}`}>آزمون مجدد</LinkButton>
          </>
        }
      />

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="درصد نهایی" value={formatPercentX100(a.percentage)} tone="green" hint={res.exam.settings.negativeMarking ? "با احتساب نمره منفی" : undefined} />
        <StatCard label="تعداد سؤالات" value={toFa(total)} tone="slate" />
        <StatCard label="پاسخ‌های صحیح" value={toFa(a.correctCount)} tone="green" />
        <StatCard label="پاسخ‌های نادرست" value={toFa(a.wrongCount)} tone="red" />
        <StatCard label="سؤالات بدون پاسخ" value={toFa(a.unansweredCount)} tone="slate" />
        <StatCard label="درصد پاسخ‌گویی" value={formatPercent(total ? (answered / total) * 100 : 0)} />
        <StatCard label="مدت زمان آزمون" value={<span className="text-xl">{formatDuration(durationSec)}</span>} tone="slate" hint={`مدت مجاز: ${toFa(res.exam.durationMinutes)} دقیقه`} />
        <Card>
          <Donut
            parts={[
              { label: "صحیح", value: a.correctCount ?? 0, color: "#10b981" },
              { label: "نادرست", value: a.wrongCount ?? 0, color: "#ef4444" },
              { label: "بدون پاسخ", value: a.unansweredCount ?? 0, color: "#94a3b8" },
            ]}
          />
        </Card>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="mb-4 font-bold text-navy-900">عملکرد در دروس</h2>
          <PerformanceList rows={res.bySubject} />
        </Card>
        <Card>
          <h2 className="mb-4 font-bold text-navy-900">عملکرد در مباحث</h2>
          {res.byTopic.length ? <PerformanceList rows={res.byTopic} /> : <p className="text-sm text-slate-500">موردی برای نمایش وجود ندارد</p>}
        </Card>
      </div>

      <section>
        <h2 className="mb-3 text-xl font-bold text-navy-900">بررسی پاسخ‌ها</h2>
        <div className="mb-4 flex flex-wrap gap-2">
          {tabs.map((t) => (
            <Link
              key={t.key}
              href={`/attempts/${attemptId}/result?filter=${t.key}`}
              className={cn(
                "rounded-full border px-4 py-1.5 text-sm",
                filter === t.key ? "border-blue-700 bg-blue-700 text-white" : "border-slate-300 bg-white hover:bg-slate-50",
              )}
            >
              {t.label}
            </Link>
          ))}
        </div>
        {rows.length === 0 && <p className="rounded-xl bg-white p-6 text-center text-slate-500">موردی برای نمایش وجود ندارد</p>}
        <div className="space-y-4">
          {rows.map((r) => {
            const correct = r.snapshot.correctPosition;
            const status = r.selected === null ? "unanswered" : r.selected === correct ? "correct" : "wrong";
            return (
              <Card key={r.id}>
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <span className="font-bold text-navy-900">سؤال {toFa(r.position)}</span>
                  <Badge tone="blue">{r.subjectName}</Badge>
                  {r.topicName && <Badge>{r.topicName}</Badge>}
                  <Badge tone={r.snapshot.difficulty === "easy" ? "green" : r.snapshot.difficulty === "hard" ? "red" : "amber"}>
                    {DIFFICULTY_LABELS[r.snapshot.difficulty]}
                  </Badge>
                  <span className="ms-auto">
                    <Badge tone={status === "correct" ? "green" : status === "wrong" ? "red" : "slate"}>
                      {status === "correct" ? "پاسخ صحیح" : status === "wrong" ? "پاسخ نادرست" : "بدون پاسخ"}
                    </Badge>
                  </span>
                </div>
                <div className="mb-4 leading-9">
                  <RichText text={r.snapshot.text} />
                </div>
                {r.snapshot.imageId && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={`/api/media/${r.snapshot.imageId}`} alt="تصویر سؤال" className="mb-4 max-h-80 rounded-lg border" />
                )}
                <ul className="space-y-2">
                  {r.snapshot.options.map((o) => {
                    const isCorrect = o.position === correct;
                    const isChosenWrong = r.selected === o.position && !isCorrect;
                    return (
                      <li
                        key={o.position}
                        className={cn(
                          "flex items-start gap-3 rounded-lg border p-3",
                          isCorrect ? "border-emerald-500 bg-emerald-50" : isChosenWrong ? "border-red-400 bg-red-50" : "border-slate-200",
                        )}
                      >
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-current text-sm">{toFa(o.position)}</span>
                        <span className="min-w-0 flex-1">
                          <RichText text={o.text} />
                        </span>
                        {isCorrect && <span className="text-xs font-medium text-emerald-700">پاسخ صحیح</span>}
                        {r.selected === o.position && <span className={cn("text-xs font-medium", isCorrect ? "text-emerald-700" : "text-red-600")}>پاسخ شما</span>}
                      </li>
                    );
                  })}
                </ul>
                <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
                  <details className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-4 py-2">
                    <summary className="cursor-pointer text-sm font-medium text-blue-700">مشاهده پاسخ تشریحی</summary>
                    <div className="mt-2 text-sm leading-8">
                      {r.snapshot.explanation ? <RichText text={r.snapshot.explanation} /> : <span className="text-slate-500">برای این سؤال پاسخ تشریحی ثبت نشده است.</span>}
                    </div>
                  </details>
                  {r.questionId && <BookmarkButton questionId={r.questionId} initial={bmSet.has(r.questionId)} />}
                </div>
              </Card>
            );
          })}
        </div>
      </section>
    </div>
  );
}
