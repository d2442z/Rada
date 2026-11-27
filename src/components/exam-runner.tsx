"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { markQuestionAction, saveAnswerAction, submitExamAction } from "@/app/actions/exams";
import { Alert, Button, Card, cn } from "@/components/ui";
import { formatClock, toFa } from "@/lib/fa";

export type RunnerQuestion = {
  id: number;
  position: number;
  subjectName: string;
  content: ReactNode;
  imageId: number | null;
  options: { position: number; content: ReactNode }[];
};
type AnswerMap = Record<number, { selected: number | null; marked: boolean }>;

export function ExamRunner({
  attemptId,
  title,
  questions,
  initialAnswers,
  endsAtMs,
  serverNowMs,
}: {
  attemptId: number;
  title: string;
  questions: RunnerQuestion[];
  initialAnswers: AnswerMap;
  endsAtMs: number;
  serverNowMs: number;
}) {
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<AnswerMap>(initialAnswers);
  const [syncError, setSyncError] = useState(false);
  const [saved, setSaved] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  // Offset between the server clock and this device's clock (server stays authoritative).
  const offset = useRef(serverNowMs - Date.now());
  const [remaining, setRemaining] = useState(() => Math.ceil((endsAtMs - serverNowMs) / 1000));
  const unsynced = useRef(new Map<string, () => Promise<{ ok: boolean; code?: string }>>());
  const submittedRef = useRef(false);

  const q = questions[index];
  const a = answers[q.id] ?? { selected: null, marked: false };

  const answeredCount = useMemo(
    () => questions.filter((x) => answers[x.id]?.selected != null).length,
    [questions, answers],
  );
  const markedCount = useMemo(() => questions.filter((x) => answers[x.id]?.marked).length, [questions, answers]);

  const flush = useCallback(async () => {
    let failed = false;
    for (const [key, job] of [...unsynced.current]) {
      try {
        const r = await job();
        if (r.ok || r.code === "invalid") unsynced.current.delete(key);
        else if (r.code === "closed") {
          router.replace(`/attempts/${attemptId}/result`);
          return;
        }
      } catch {
        failed = true;
      }
    }
    setSyncError(failed || unsynced.current.size > 0);
  }, [attemptId, router]);

  // Retry unsynced changes periodically and when the connection returns.
  useEffect(() => {
    const t = setInterval(() => unsynced.current.size && void flush(), 5000);
    const on = () => void flush();
    window.addEventListener("online", on);
    return () => {
      clearInterval(t);
      window.removeEventListener("online", on);
    };
  }, [flush]);

  const submit = useCallback(async () => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    setSubmitting(true);
    await flush();
    for (let i = 0; i < 3; i++) {
      try {
        const r = await submitExamAction(attemptId);
        if (r.ok) {
          router.replace(`/attempts/${attemptId}/result`);
          return;
        }
      } catch {
        await new Promise((r) => setTimeout(r, 1500));
      }
    }
    submittedRef.current = false;
    setSubmitting(false);
    setSyncError(true);
  }, [attemptId, flush, router]);

  // Countdown. When it reaches zero the exam is submitted automatically
  // (the server enforces the deadline independently).
  useEffect(() => {
    const t = setInterval(() => {
      const left = Math.ceil((endsAtMs - (Date.now() + offset.current)) / 1000);
      setRemaining(left);
      if (left <= 0) void submit();
    }, 1000);
    return () => clearInterval(t);
  }, [endsAtMs, submit]);

  function persist(key: string, job: () => Promise<{ ok: boolean; code?: string }>) {
    unsynced.current.set(key, job);
    void flush().then(() => setSaved(unsynced.current.size === 0));
  }

  function select(position: number | null) {
    setAnswers((s) => ({ ...s, [q.id]: { selected: position, marked: s[q.id]?.marked ?? false } }));
    setSaved(false);
    persist(`a${q.id}`, () => saveAnswerAction(attemptId, q.id, position));
  }

  function toggleMark() {
    const next = !a.marked;
    setAnswers((s) => ({ ...s, [q.id]: { selected: s[q.id]?.selected ?? null, marked: next } }));
    persist(`m${q.id}`, () => markQuestionAction(attemptId, q.id, next));
  }

  const low = remaining <= 60;

  return (
    <div className="mx-auto max-w-6xl p-3 sm:p-6">
      <header className="sticky top-0 z-30 mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-navy-900 px-4 py-3 text-white shadow">
        <div className="min-w-0">
          <p className="truncate font-bold">{title}</p>
          <p className="text-sm text-navy-100">
            سؤال {toFa(index + 1)} از {toFa(questions.length)}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className={cn("rounded-lg px-3 py-1.5 text-center", low ? "bg-red-600" : "bg-white/10")} aria-live="off">
            <p className="text-[11px] text-white/80">زمان باقی‌مانده</p>
            <p className="text-lg font-bold tabular-nums" dir="ltr">
              {formatClock(remaining)}
            </p>
          </div>
          <Button type="button" variant="success" onClick={() => setConfirming(true)} disabled={submitting}>
            پایان آزمون
          </Button>
        </div>
      </header>

      {syncError && (
        <div className="mb-4">
          <Alert tone="error">
            ارتباط با سرور برقرار نیست. پاسخ‌های شما نگه‌داری می‌شود و پس از اتصال دوباره به‌صورت خودکار ذخیره خواهد شد.
          </Alert>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[1fr_18rem]">
        <Card className="min-w-0">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">{q.subjectName}</span>
            <button
              type="button"
              onClick={toggleMark}
              aria-pressed={a.marked}
              className={cn(
                "rounded-lg border px-3 py-1.5 text-sm",
                a.marked ? "border-amber-400 bg-amber-50 text-amber-700" : "border-slate-300 text-slate-600 hover:bg-slate-50",
              )}
            >
              {a.marked ? "⚑ برداشتن علامت" : "⚐ علامت‌گذاری برای بررسی"}
            </button>
          </div>

          <div className="mb-5 text-lg leading-9">{q.content}</div>
          {q.imageId && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={`/api/media/${q.imageId}`} alt="تصویر سؤال" className="mb-5 max-h-96 rounded-lg border border-slate-200" />
          )}

          <ul className="space-y-2" role="radiogroup" aria-label="گزینه‌ها">
            {q.options.map((o) => {
              const on = a.selected === o.position;
              return (
                <li key={o.position}>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => select(o.position)}
                    className={cn(
                      "flex w-full items-start gap-3 rounded-lg border p-3 text-start transition-colors",
                      on ? "border-blue-600 bg-blue-50" : "border-slate-200 bg-white hover:bg-slate-50",
                    )}
                  >
                    <span
                      className={cn(
                        "flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-sm",
                        on ? "border-blue-600 bg-blue-600 text-white" : "border-slate-300 text-slate-600",
                      )}
                    >
                      {toFa(o.position)}
                    </span>
                    <span className="min-w-0 flex-1">{o.content}</span>
                  </button>
                </li>
              );
            })}
          </ul>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <div className="flex gap-2">
              <Button type="button" variant="secondary" disabled={index === 0} onClick={() => setIndex(index - 1)}>
                → سؤال قبلی
              </Button>
              <Button type="button" variant="secondary" disabled={index === questions.length - 1} onClick={() => setIndex(index + 1)}>
                سؤال بعدی ←
              </Button>
            </div>
            <div className="flex items-center gap-3 text-sm">
              {a.selected !== null && (
                <button type="button" onClick={() => select(null)} className="text-slate-500 hover:text-red-600">
                  پاک کردن پاسخ
                </button>
              )}
              <span className={cn(syncError ? "text-red-600" : saved ? "text-emerald-600" : "text-slate-400")}>
                {syncError ? "ذخیره‌نشده" : saved ? "✓ پاسخ ذخیره شد" : "ذخیره پاسخ: خودکار"}
              </span>
            </div>
          </div>
        </Card>

        <aside>
          <Card className="lg:sticky lg:top-24">
            <h2 className="mb-3 font-bold text-navy-900">پیمایش سؤالات</h2>
            <div className="grid grid-cols-5 gap-2">
              {questions.map((x, i) => {
                const st = answers[x.id];
                return (
                  <button
                    key={x.id}
                    type="button"
                    onClick={() => setIndex(i)}
                    aria-label={`سؤال ${toFa(i + 1)}`}
                    aria-current={i === index}
                    className={cn(
                      "relative h-9 rounded-md border text-sm",
                      st?.selected != null ? "border-blue-600 bg-blue-600 text-white" : "border-slate-300 bg-white text-slate-700",
                      i === index && "ring-2 ring-navy-900 ring-offset-1",
                    )}
                  >
                    {toFa(i + 1)}
                    {st?.marked && <span className="absolute -top-1 -end-1 h-2.5 w-2.5 rounded-full bg-amber-400" />}
                  </button>
                );
              })}
            </div>
            <ul className="mt-4 space-y-1 text-sm text-slate-600">
              <li>
                سؤالات پاسخ‌داده‌شده: <b className="text-blue-700">{toFa(answeredCount)}</b>
              </li>
              <li>
                سؤالات بدون پاسخ: <b>{toFa(questions.length - answeredCount)}</b>
              </li>
              <li>
                علامت‌گذاری‌شده: <b className="text-amber-600">{toFa(markedCount)}</b>
              </li>
            </ul>
          </Card>
        </aside>
      </div>

      {confirming && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby="finish-title">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <h2 id="finish-title" className="mb-2 text-lg font-bold text-navy-900">
              پایان آزمون
            </h2>
            <p className="text-sm text-slate-600">
              {questions.length - answeredCount > 0
                ? `${toFa(questions.length - answeredCount)} سؤال بدون پاسخ مانده است. `
                : ""}
              پس از پایان آزمون امکان تغییر پاسخ‌ها وجود ندارد. آیا مطمئن هستید؟
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setConfirming(false)} disabled={submitting}>
                ادامه آزمون
              </Button>
              <Button type="button" variant="success" onClick={() => void submit()} disabled={submitting}>
                {submitting ? "در حال ثبت نتیجه…" : "پایان آزمون"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
