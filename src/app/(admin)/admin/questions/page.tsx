import type { Metadata } from "next";
import Link from "next/link";
import { deleteQuestionAction, setQuestionStatusAction } from "@/app/actions/admin";
import { ConfirmButton } from "@/components/confirm-button";
import { QuestionFilters } from "@/components/question-filters";
import { Alert, Badge, EmptyState, LinkButton, PageHeader, Pagination, Table, td, th } from "@/components/ui";
import { requireAdmin } from "@/lib/auth/session";
import { DIFFICULTY_LABELS, toFa } from "@/lib/fa";
import { getAvailableYears, parseQuestionQuery, searchQuestions } from "@/server/questions";
import { getStructure } from "@/server/structure";

export const metadata: Metadata = { title: "مدیریت سؤالات" };

type SP = Record<string, string | string[] | undefined>;

function plain(text: string) {
  return text.replace(/```[\s\S]*?```/g, " [کد] ").replace(/\$+/g, "").slice(0, 110);
}

export default async function AdminQuestionsPage({ searchParams }: { searchParams: Promise<SP> }) {
  await requireAdmin();
  const sp = await searchParams;
  const [structure, years, result] = await Promise.all([
    getStructure(),
    getAvailableYears(false),
    searchQuestions(parseQuestionQuery(sp), null, false),
  ]);
  const initial = Object.fromEntries(Object.entries(sp).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));
  const hrefFor = (page: number) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(sp)) {
      const val = Array.isArray(v) ? v[0] : v;
      if (val && k !== "page" && k !== "saved") p.set(k, val);
    }
    p.set("page", String(page));
    return `/admin/questions?${p}`;
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="مدیریت سؤالات"
        subtitle={`${toFa(result.total)} سؤال`}
        actions={
          <>
            <LinkButton href="/admin/import" variant="secondary">
              درون‌ریزی سؤالات
            </LinkButton>
            <LinkButton href="/admin/questions/new">افزودن سؤال جدید</LinkButton>
          </>
        }
      />
      {sp.saved && <Alert tone="success">عملیات با موفقیت انجام شد</Alert>}
      <QuestionFilters structure={structure} years={years} initial={initial} action="/admin/questions" showStatus />
      {result.items.length === 0 ? (
        <EmptyState title="موردی برای نمایش وجود ندارد" />
      ) : (
        <Table>
          <thead>
            <tr>
              <th className={th}>شناسه</th>
              <th className={th}>متن سؤال</th>
              <th className={th}>درس / مبحث</th>
              <th className={th}>سال</th>
              <th className={th}>دشواری</th>
              <th className={th}>وضعیت</th>
              <th className={th}>عملیات</th>
            </tr>
          </thead>
          <tbody>
            {result.items.map((q) => (
              <tr key={q.id}>
                <td className={td}>{toFa(q.id)}</td>
                <td className={`${td} max-w-xs`}>
                  <p dir="auto" className="line-clamp-2">
                    {plain(q.text)}
                  </p>
                </td>
                <td className={td}>
                  {q.subjectName}
                  {q.topicName && <span className="block text-xs text-slate-500">{q.topicName}</span>}
                </td>
                <td className={td}>{q.year ? toFa(String(q.year)) : "—"}</td>
                <td className={td}>{DIFFICULTY_LABELS[q.difficulty]}</td>
                <td className={td}>
                  <Badge tone={q.status === "published" ? "green" : "amber"}>
                    {q.status === "published" ? "منتشرشده" : "پیش‌نویس"}
                  </Badge>
                </td>
                <td className={td}>
                  <div className="flex flex-wrap gap-2">
                    <Link href={`/admin/questions/${q.id}/edit`} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-50">
                      ویرایش
                    </Link>
                    <ConfirmButton
                      action={setQuestionStatusAction.bind(null, q.id, q.status === "published" ? "draft" : "published")}
                      label={q.status === "published" ? "لغو انتشار" : "انتشار"}
                      variant={q.status === "published" ? "secondary" : "success"}
                      confirmText={null}
                    />
                    <ConfirmButton
                      action={deleteQuestionAction.bind(null, q.id)}
                      label="حذف"
                      confirmText="آیا از حذف این سؤال مطمئن هستید؟ آزمون‌های قبلی کاربران تغییری نمی‌کنند."
                    />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <Pagination page={result.page} pageCount={result.pageCount} hrefFor={hrefFor} />
    </div>
  );
}
