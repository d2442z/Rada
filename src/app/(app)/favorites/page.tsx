import type { Metadata } from "next";
import { QuestionCard } from "@/components/question-card";
import { QuestionFilters } from "@/components/question-filters";
import { EmptyState, LinkButton, PageHeader, Pagination } from "@/components/ui";
import { requireUser } from "@/lib/auth/session";
import { toFa } from "@/lib/fa";
import { getAvailableYears, parseQuestionQuery, searchQuestions } from "@/server/questions";
import { getStructure } from "@/server/structure";

export const metadata: Metadata = { title: "علاقه‌مندی‌ها" };

type SP = Record<string, string | string[] | undefined>;

export default async function FavoritesPage({ searchParams }: { searchParams: Promise<SP> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const query = { ...parseQuestionQuery(sp), bookmarkedBy: user.id };
  const [structure, years, result] = await Promise.all([
    getStructure(),
    getAvailableYears(),
    searchQuestions(query, user.id, true),
  ]);
  const hrefFor = (page: number) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(sp)) {
      const val = Array.isArray(v) ? v[0] : v;
      if (val && k !== "page") p.set(k, val);
    }
    p.set("page", String(page));
    return `/favorites?${p.toString()}`;
  };
  const initial = Object.fromEntries(Object.entries(sp).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));

  return (
    <div className="space-y-5">
      <PageHeader title="سؤالات مورد علاقه شما" subtitle={`${toFa(result.total)} سؤال ذخیره‌شده`} />
      <QuestionFilters structure={structure} years={years} initial={initial} action="/favorites" />
      {result.items.length === 0 ? (
        <EmptyState
          title="موردی برای نمایش وجود ندارد"
          hint="در بانک سؤالات، روی «افزودن به علاقه‌مندی‌ها» بزنید تا سؤال اینجا ذخیره شود."
          action={<LinkButton href="/questions">رفتن به بانک سؤالات</LinkButton>}
        />
      ) : (
        <div className="space-y-4">
          {result.items.map((q) => (
            <QuestionCard key={q.id} q={q} />
          ))}
        </div>
      )}
      <Pagination page={result.page} pageCount={result.pageCount} hrefFor={hrefFor} />
    </div>
  );
}
