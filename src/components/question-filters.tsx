"use client";

import Link from "next/link";
import { useState } from "react";
import { Button, Input, Select, buttonClass } from "@/components/ui";
import { DIFFICULTY_LABELS, EXAM_TYPE_LABELS, toFa } from "@/lib/fa";
import type { Structure } from "@/server/structure";

export type FilterValues = {
  q?: string;
  field?: string;
  group?: string;
  subject?: string;
  topic?: string;
  year?: string;
  examType?: string;
  difficulty?: string;
  explained?: string;
  sort?: string;
  status?: string;
};

/**
 * GET form: cascading selects (field -> group/subject -> topic). Filtering happens
 * on the server through URL parameters, so the whole bank is never sent to the browser.
 */
export function QuestionFilters({
  structure,
  years,
  initial,
  action,
  showStatus,
}: {
  structure: Structure;
  years: number[];
  initial: FilterValues;
  action: string;
  showStatus?: boolean;
}) {
  const [field, setField] = useState(initial.field ?? "");
  const [subject, setSubject] = useState(initial.subject ?? "");
  const groups = structure.groups.filter((g) => String(g.fieldId) === field);
  const subjects = structure.subjects.filter((s) => String(s.fieldId) === field);
  const topics = structure.topics.filter((t) => String(t.subjectId) === subject);

  return (
    <form action={action} method="get" className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2">
          <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="f-q">
            جستجوی سؤال
          </label>
          <Input id="f-q" name="q" defaultValue={initial.q} placeholder="کلمه کلیدی در متن سؤال…" />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="f-field">
            رشته تحصیلی
          </label>
          <Select
            id="f-field"
            name="field"
            value={field}
            onChange={(e) => {
              setField(e.target.value);
              setSubject("");
            }}
          >
            <option value="">انتخاب رشته</option>
            {structure.fields.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="f-group">
            گروه آزمایشی
          </label>
          <Select id="f-group" name="group" defaultValue={initial.group} key={`g-${field}`} disabled={!field}>
            <option value="">همه گروه‌ها</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="f-subject">
            درس
          </label>
          <Select
            id="f-subject"
            name="subject"
            value={subject}
            disabled={!field}
            onChange={(e) => setSubject(e.target.value)}
          >
            <option value="">انتخاب درس</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="f-topic">
            مبحث
          </label>
          <Select id="f-topic" name="topic" defaultValue={initial.topic} key={`t-${subject}`} disabled={!subject}>
            <option value="">انتخاب مبحث</option>
            {topics.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="f-year">
            سال کنکور
          </label>
          <Select id="f-year" name="year" defaultValue={initial.year}>
            <option value="">انتخاب سال</option>
            {years.map((y) => (
              <option key={y} value={y}>
                {toFa(String(y))}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="f-type">
            نوع آزمون
          </label>
          <Select id="f-type" name="examType" defaultValue={initial.examType}>
            <option value="">همه انواع</option>
            {Object.entries(EXAM_TYPE_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="f-diff">
            سطح دشواری
          </label>
          <Select id="f-diff" name="difficulty" defaultValue={initial.difficulty}>
            <option value="">انتخاب سطح دشواری</option>
            {Object.entries(DIFFICULTY_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="f-sort">
            مرتب‌سازی
          </label>
          <Select id="f-sort" name="sort" defaultValue={initial.sort}>
            <option value="">جدیدترین</option>
            <option value="year_desc">سال: نزولی</option>
            <option value="year_asc">سال: صعودی</option>
            <option value="difficulty_asc">دشواری: آسان به سخت</option>
            <option value="difficulty_desc">دشواری: سخت به آسان</option>
          </Select>
        </div>
        {showStatus && (
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="f-status">
              وضعیت انتشار
            </label>
            <Select id="f-status" name="status" defaultValue={initial.status}>
              <option value="">همه</option>
              <option value="published">منتشرشده</option>
              <option value="draft">پیش‌نویس</option>
            </Select>
          </div>
        )}
        <label className="flex items-center gap-2 self-end pb-2 text-sm text-slate-700">
          <input type="checkbox" name="explained" value="1" defaultChecked={initial.explained === "1"} className="h-4 w-4 accent-blue-700" />
          فقط دارای پاسخ تشریحی
        </label>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button type="submit">اعمال فیلترها</Button>
        <Link href={action} className={buttonClass("secondary")}>
          پاک کردن فیلترها
        </Link>
      </div>
    </form>
  );
}
