"use client";

import { useEffect, useState } from "react";
import { checkAvailabilityAction, createExamAction } from "@/app/actions/exams";
import { ActionForm, FormField } from "@/components/action-form";
import { Alert, Card, Input, Select } from "@/components/ui";
import { DIFFICULTIES, DIFFICULTY_LABELS, EXAM_TYPES, EXAM_TYPE_LABELS, toFa } from "@/lib/fa";
import type { Structure } from "@/server/structure";

function toggle<T>(set: T[], v: T): T[] {
  return set.includes(v) ? set.filter((x) => x !== v) : [...set, v];
}

const chk = "h-4 w-4 accent-blue-700";

export function ExamBuilder({ structure, years }: { structure: Structure; years: number[] }) {
  const [fieldId, setFieldId] = useState("");
  const [groupId, setGroupId] = useState("");
  const [subjectIds, setSubjectIds] = useState<number[]>([]);
  const [topicIds, setTopicIds] = useState<number[]>([]);
  const [yrs, setYrs] = useState<number[]>([]);
  const [types, setTypes] = useState<string[]>([]);
  const [diffs, setDiffs] = useState<string[]>([]);
  const [count, setCount] = useState("20");
  const [available, setAvailable] = useState<number | null>(null);

  const groups = structure.groups.filter((g) => String(g.fieldId) === fieldId);
  const subjects = structure.subjects.filter((s) => String(s.fieldId) === fieldId);
  const topics = structure.topics.filter((t) => subjectIds.includes(t.subjectId));

  // Live availability check (debounced) against the server.
  useEffect(() => {
    if (!fieldId) return;
    let cancelled = false;
    const t = setTimeout(async () => {
      const r = await checkAvailabilityAction({
        fieldId: Number(fieldId),
        examGroupId: groupId ? Number(groupId) : undefined,
        subjectIds,
        topicIds,
        years: yrs,
        examTypes: types,
        difficulties: diffs,
      });
      if (!cancelled) setAvailable(r.ok ? r.available : null);
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [fieldId, groupId, subjectIds, topicIds, yrs, types, diffs]);

  const n = parseInt(count, 10);
  const insufficient = available !== null && Number.isFinite(n) && n > available;

  return (
    <ActionForm action={createExamAction} submitLabel="تولید آزمون" pendingLabel="در حال تولید آزمون…" className="space-y-5">
      <Card className="space-y-4">
        <h2 className="font-bold text-navy-900">۱. انتخاب رشته و درس‌ها</h2>
        <FormField name="title" label="عنوان آزمون (اختیاری)">
          <Input name="title" maxLength={160} placeholder="مثال: مرور ساختمان داده" />
        </FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField name="fieldId" label="رشته تحصیلی">
            <Select
              name="fieldId"
              value={fieldId}
              onChange={(e) => {
                setFieldId(e.target.value);
                setGroupId("");
                setSubjectIds([]);
                setTopicIds([]);
                setAvailable(null);
              }}
            >
              <option value="">انتخاب رشته</option>
              {structure.fields.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </Select>
          </FormField>
          <FormField name="examGroupId" label="گروه آزمایشی">
            <Select name="examGroupId" value={groupId} onChange={(e) => setGroupId(e.target.value)} disabled={!fieldId}>
              <option value="">همه گروه‌ها</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </Select>
          </FormField>
        </div>

        <fieldset>
          <legend className="mb-2 text-sm font-medium text-slate-700">دروس (در صورت عدم انتخاب، همه دروس)</legend>
          {!fieldId ? (
            <p className="text-sm text-slate-500">ابتدا رشته تحصیلی را انتخاب کنید.</p>
          ) : subjects.length === 0 ? (
            <p className="text-sm text-slate-500">موردی برای نمایش وجود ندارد</p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {subjects.map((s) => (
                <div key={s.id} className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2">
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      className={chk}
                      name="subjectIds"
                      value={s.id}
                      checked={subjectIds.includes(s.id)}
                      onChange={() => {
                        const next = toggle(subjectIds, s.id);
                        setSubjectIds(next);
                        setTopicIds((t) =>
                          t.filter((id) => {
                            const topic = structure.topics.find((x) => x.id === id);
                            return topic && next.includes(topic.subjectId);
                          }),
                        );
                      }}
                    />
                    {s.name}
                  </label>
                  {subjectIds.includes(s.id) && (
                    <label className="flex items-center gap-1 text-xs text-slate-500">
                      ضریب
                      <input
                        name={`coef_${s.id}`}
                        type="number"
                        min={0.5}
                        max={10}
                        step={0.5}
                        defaultValue={1}
                        className="w-16 rounded border border-slate-300 px-1.5 py-0.5 text-sm"
                        aria-label={`ضریب درس ${s.name}`}
                      />
                    </label>
                  )}
                </div>
              ))}
            </div>
          )}
        </fieldset>

        {topics.length > 0 && (
          <fieldset>
            <legend className="mb-2 text-sm font-medium text-slate-700">انتخاب مباحث (اختیاری)</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {topics.map((t) => (
                <label key={t.id} className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm">
                  <input
                    type="checkbox"
                    className={chk}
                    name="topicIds"
                    value={t.id}
                    checked={topicIds.includes(t.id)}
                    onChange={() => setTopicIds(toggle(topicIds, t.id))}
                  />
                  {t.name}
                </label>
              ))}
            </div>
          </fieldset>
        )}
      </Card>

      <Card className="space-y-4">
        <h2 className="font-bold text-navy-900">۲. فیلتر سؤالات</h2>
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-slate-700">سال کنکور (در صورت عدم انتخاب، همه سال‌ها)</legend>
          <div className="flex flex-wrap gap-3">
            {years.length === 0 && <span className="text-sm text-slate-500">موردی برای نمایش وجود ندارد</span>}
            {years.map((y) => (
              <label key={y} className="flex items-center gap-1.5 text-sm">
                <input type="checkbox" className={chk} name="years" value={y} checked={yrs.includes(y)} onChange={() => setYrs(toggle(yrs, y))} />
                {toFa(String(y))}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="grid gap-4 sm:grid-cols-2">
          <fieldset>
            <legend className="mb-2 text-sm font-medium text-slate-700">نوع آزمون</legend>
            <div className="flex flex-wrap gap-3">
              {EXAM_TYPES.map((t) => (
                <label key={t} className="flex items-center gap-1.5 text-sm">
                  <input type="checkbox" className={chk} name="examTypes" value={t} checked={types.includes(t)} onChange={() => setTypes(toggle(types, t))} />
                  {EXAM_TYPE_LABELS[t]}
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="mb-2 text-sm font-medium text-slate-700">سطح دشواری</legend>
            <div className="flex flex-wrap gap-3">
              {DIFFICULTIES.map((d) => (
                <label key={d} className="flex items-center gap-1.5 text-sm">
                  <input type="checkbox" className={chk} name="difficulties" value={d} checked={diffs.includes(d)} onChange={() => setDiffs(toggle(diffs, d))} />
                  {DIFFICULTY_LABELS[d]}
                </label>
              ))}
            </div>
          </fieldset>
        </div>
      </Card>

      <Card className="space-y-4">
        <h2 className="font-bold text-navy-900">۳. تنظیمات آزمون</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <FormField name="count" label="تعداد سؤالات">
            <Input name="count" type="number" min={1} max={100} value={count} onChange={(e) => setCount(e.target.value)} />
          </FormField>
          <FormField name="durationMinutes" label="مدت زمان آزمون (دقیقه)">
            <Input name="durationMinutes" type="number" min={1} max={300} defaultValue={30} />
          </FormField>
          <FormField name="negative" label="نمره منفی">
            <Select name="negative" defaultValue="none">
              <option value="none">بدون نمره منفی</option>
              <option value="third">هر ۳ پاسخ غلط، یک پاسخ صحیح را حذف می‌کند</option>
              <option value="quarter">هر ۴ پاسخ غلط، یک پاسخ صحیح را حذف می‌کند</option>
            </Select>
          </FormField>
        </div>
        {fieldId && available !== null && (
          <Alert tone={insufficient ? "error" : "info"}>
            {insufficient
              ? `تعداد سؤالات موجود کافی نیست؛ فقط ${toFa(available)} سؤال مطابق فیلترهای شما وجود دارد.`
              : `تعداد سؤالات موجود مطابق فیلترها: ${toFa(available)}`}
          </Alert>
        )}
      </Card>
    </ActionForm>
  );
}
