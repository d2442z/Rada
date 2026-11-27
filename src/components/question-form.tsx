"use client";

import { useState } from "react";
import { saveQuestionAction } from "@/app/actions/admin";
import { ActionForm, FormField } from "@/components/action-form";
import { Card, Input, Select, Textarea } from "@/components/ui";
import { DIFFICULTY_LABELS, EXAM_TYPE_LABELS } from "@/lib/fa";
import type { Structure } from "@/server/structure";

export type QuestionInit = {
  id?: number;
  fieldId?: number;
  examGroupId?: number | null;
  subjectId?: number;
  topicId?: number | null;
  year?: number | null;
  number?: number | null;
  examType?: string;
  difficulty?: string;
  text?: string;
  source?: string | null;
  status?: string;
  options?: string[];
  correct?: number;
  explanation?: string | null;
  imageId?: number | null;
};

export function QuestionForm({ structure, init }: { structure: Structure; init: QuestionInit }) {
  const [fieldId, setFieldId] = useState(init.fieldId ? String(init.fieldId) : "");
  const [subjectId, setSubjectId] = useState(init.subjectId ? String(init.subjectId) : "");
  const [optCount, setOptCount] = useState(Math.max(2, init.options?.length ?? 4));
  const [correct, setCorrect] = useState(init.correct ?? 1);

  const groups = structure.groups.filter((g) => String(g.fieldId) === fieldId);
  const subjects = structure.subjects.filter((s) => String(s.fieldId) === fieldId);
  const topics = structure.topics.filter((t) => String(t.subjectId) === subjectId);

  return (
    <ActionForm action={saveQuestionAction} submitLabel={init.id ? "ذخیره تغییرات" : "ثبت سؤال"} className="space-y-5">
      {init.id && <input type="hidden" name="id" value={init.id} />}
      <input type="hidden" name="optionCount" value={optCount} />

      <Card className="space-y-4">
        <h2 className="font-bold text-navy-900">طبقه‌بندی سؤال</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField name="fieldId" label="رشته تحصیلی">
            <Select
              name="fieldId"
              value={fieldId}
              onChange={(e) => {
                setFieldId(e.target.value);
                setSubjectId("");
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
            <Select name="examGroupId" defaultValue={init.examGroupId ?? ""} key={`g${fieldId}`} disabled={!fieldId}>
              <option value="">بدون گروه</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </Select>
          </FormField>
          <FormField name="subjectId" label="درس">
            <Select name="subjectId" value={subjectId} onChange={(e) => setSubjectId(e.target.value)} disabled={!fieldId}>
              <option value="">انتخاب درس</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </FormField>
          <FormField name="topicId" label="مبحث">
            <Select name="topicId" defaultValue={init.topicId ?? ""} key={`t${subjectId}`} disabled={!subjectId}>
              <option value="">بدون مبحث</option>
              {topics.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </Select>
          </FormField>
          <FormField name="year" label="سال کنکور">
            <Input name="year" inputMode="numeric" defaultValue={init.year ?? ""} placeholder="مثال: ۱۴۰۲" />
          </FormField>
          <FormField name="number" label="شماره سؤال">
            <Input name="number" inputMode="numeric" defaultValue={init.number ?? ""} />
          </FormField>
          <FormField name="examType" label="نوع آزمون">
            <Select name="examType" defaultValue={init.examType ?? "official"}>
              {Object.entries(EXAM_TYPE_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </Select>
          </FormField>
          <FormField name="difficulty" label="سطح دشواری">
            <Select name="difficulty" defaultValue={init.difficulty ?? "medium"}>
              {Object.entries(DIFFICULTY_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </Select>
          </FormField>
        </div>
      </Card>

      <Card className="space-y-4">
        <h2 className="font-bold text-navy-900">متن سؤال و گزینه‌ها</h2>
        <FormField
          name="text"
          label="متن سؤال"
          hint="برای فرمول ریاضی از $...$ (درون‌خطی) یا $$...$$ (مستقل) و برای کد از ```‎ استفاده کنید."
        >
          <Textarea name="text" rows={5} defaultValue={init.text} />
        </FormField>

        <FormField name="image" label="تصویر سؤال (اختیاری)" hint="قالب PNG، JPEG، WebP یا GIF — حداکثر ۲ مگابایت">
          <input type="file" name="image" accept="image/png,image/jpeg,image/webp,image/gif" className="block w-full text-sm file:me-3 file:rounded-lg file:border-0 file:bg-navy-50 file:px-3 file:py-2" />
        </FormField>
        {init.imageId && (
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/api/media/${init.imageId}`} alt="تصویر فعلی" className="h-20 rounded border" />
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="removeImage" className="h-4 w-4 accent-blue-700" />
              حذف تصویر فعلی
            </label>
          </div>
        )}

        <fieldset className="space-y-3">
          <legend className="mb-1 text-sm font-medium text-slate-700">گزینه‌ها (گزینه صحیح را علامت بزنید)</legend>
          {Array.from({ length: optCount }, (_, i) => i + 1).map((n) => (
            <div key={n} className="flex items-center gap-3">
              <input
                type="radio"
                name="correct"
                value={n}
                checked={correct === n}
                onChange={() => setCorrect(n)}
                aria-label={`گزینه ${n} صحیح است`}
                className="h-4 w-4 accent-emerald-600"
              />
              <span className="w-5 text-sm text-slate-500">{n.toLocaleString("fa-IR")}</span>
              <Input name={`option_${n}`} defaultValue={init.options?.[n - 1] ?? ""} aria-label={`متن گزینه ${n}`} />
            </div>
          ))}
          <div className="flex gap-3 text-sm">
            {optCount < 6 && (
              <button type="button" className="text-blue-700 hover:underline" onClick={() => setOptCount(optCount + 1)}>
                + افزودن گزینه
              </button>
            )}
            {optCount > 2 && (
              <button
                type="button"
                className="text-red-600 hover:underline"
                onClick={() => {
                  setOptCount(optCount - 1);
                  if (correct > optCount - 1) setCorrect(1);
                }}
              >
                − حذف آخرین گزینه
              </button>
            )}
          </div>
          <FormField name="correct" label="">
            <span />
          </FormField>
        </fieldset>
      </Card>

      <Card className="space-y-4">
        <h2 className="font-bold text-navy-900">پاسخ تشریحی و انتشار</h2>
        <FormField name="explanation" label="پاسخ تشریحی (اختیاری)">
          <Textarea name="explanation" rows={5} defaultValue={init.explanation ?? ""} />
        </FormField>
        <FormField name="source" label="منبع یا مرجع (اختیاری)">
          <Input name="source" defaultValue={init.source ?? ""} maxLength={250} />
        </FormField>
        <FormField name="status" label="وضعیت انتشار">
          <Select name="status" defaultValue={init.status ?? "draft"}>
            <option value="draft">پیش‌نویس</option>
            <option value="published">منتشرشده</option>
          </Select>
        </FormField>
      </Card>
    </ActionForm>
  );
}
