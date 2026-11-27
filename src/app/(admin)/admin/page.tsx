import type { Metadata } from "next";
import { Card, PageHeader, ProgressBar, StatCard } from "@/components/ui";
import { requireAdmin } from "@/lib/auth/session";
import { formatDateTime, toFa } from "@/lib/fa";
import { getAdminStats } from "@/server/admin";

export const metadata: Metadata = { title: "آمار سامانه" };

const ACTION_LABELS: Record<string, string> = {
  "question.create": "ایجاد سؤال",
  "question.update": "ویرایش سؤال",
  "question.delete": "حذف سؤال",
  "question.publish": "انتشار سؤال",
  "question.unpublish": "لغو انتشار سؤال",
  "question.import": "درون‌ریزی سؤالات",
  "user.update": "ویرایش کاربر",
  "field.create": "ایجاد رشته",
  "field.update": "ویرایش رشته",
  "field.delete": "حذف رشته",
  "group.create": "ایجاد گروه آزمایشی",
  "group.update": "ویرایش گروه آزمایشی",
  "group.delete": "حذف گروه آزمایشی",
  "subject.create": "ایجاد درس",
  "subject.update": "ویرایش درس",
  "subject.delete": "حذف درس",
  "topic.create": "ایجاد مبحث",
  "topic.update": "ویرایش مبحث",
  "topic.delete": "حذف مبحث",
};

export default async function AdminHomePage() {
  await requireAdmin();
  const s = await getAdminStats();
  const maxUse = Math.max(1, ...s.topSubjects.map((t) => t.n));
  return (
    <div className="space-y-6">
      <PageHeader title="آمار سامانه" subtitle="نمای کلی فعالیت‌های پلتفرم" />
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="تعداد کاربران" value={toFa(s.users)} />
        <StatCard label="تعداد سؤالات" value={toFa(s.questions)} hint={`${toFa(s.published)} سؤال منتشرشده`} tone="green" />
        <StatCard label="تعداد آزمون‌ها" value={toFa(s.exams)} tone="slate" />
        <StatCard label="تعداد دفعات شرکت در آزمون" value={toFa(s.attempts)} hint={`${toFa(s.finishedAttempts)} مورد پایان‌یافته`} />
      </section>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="mb-4 font-bold text-navy-900">پراستفاده‌ترین دروس در آزمون‌ها</h2>
          {s.topSubjects.length === 0 ? (
            <p className="text-sm text-slate-500">موردی برای نمایش وجود ندارد</p>
          ) : (
            <ul className="space-y-4">
              {s.topSubjects.map((t) => (
                <li key={t.name}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span className="font-medium text-navy-900">{t.name}</span>
                    <span className="text-xs text-slate-500">{toFa(t.n)} سؤال در آزمون‌ها</span>
                  </div>
                  <ProgressBar value={(t.n / maxUse) * 100} />
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card>
          <h2 className="mb-4 font-bold text-navy-900">آخرین عملیات مدیریتی</h2>
          {s.logs.length === 0 ? (
            <p className="text-sm text-slate-500">موردی برای نمایش وجود ندارد</p>
          ) : (
            <ul className="divide-y divide-slate-100 text-sm">
              {s.logs.map((l) => (
                <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <span>
                    <b>{l.userName ?? "—"}</b> — {ACTION_LABELS[l.action] ?? l.action}
                    {l.entityId ? ` (${toFa(l.entityId)})` : ""}
                  </span>
                  <span className="text-xs text-slate-500">{formatDateTime(l.at)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
