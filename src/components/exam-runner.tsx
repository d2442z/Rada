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
  const offset = useRef(0);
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
    offset.current = serverNowMs - Date.now();
    const t = setInterval(() => {
      const left = Math.ceil((endsAtMs - (Date.now() + offset.current)) / 1000);
      setRemaining(left);
      if (left <= 0) void submit();
    }, 1000);
    return () => clearInterval(t);
  }, [endsAtMs, serverNowMs, submit]);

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
            ط³ط¤ط§ظ„ {toFa(index + 1)} ط§ط² {toFa(questions.length)}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className={cn("rounded-lg px-3 py-1.5 text-center", low ? "bg-red-600" : "bg-white/10")} aria-live="off">
            <p className="text-[11px] text-white/80">ط²ظ…ط§ظ† ط¨ط§ظ‚غŒâ€Œظ…ط§ظ†ط¯ظ‡</p>
            <p className="text-lg font-bold tabular-nums" dir="ltr">
              {formatClock(remaining)}
            </p>
          </div>
          <Button type="button" variant="success" onClick={() => setConfirming(true)} disabled={submitting}>
            ظ¾ط§غŒط§ظ† ط¢ط²ظ…ظˆظ†
          </Button>
        </div>
      </header>

      {syncError && (
        <div className="mb-4">
          <Alert tone="error">
            ط§ط±طھط¨ط§ط· ط¨ط§ ط³ط±ظˆط± ط¨ط±ظ‚ط±ط§ط± ظ†غŒط³طھ. ظ¾ط§ط³ط®â€Œظ‡ط§غŒ ط´ظ…ط§ ظ†ع¯ظ‡â€Œط¯ط§ط±غŒ ظ…غŒâ€Œط´ظˆط¯ ظˆ ظ¾ط³ ط§ط² ط§طھطµط§ظ„ ط¯ظˆط¨ط§ط±ظ‡ ط¨ظ‡â€Œطµظˆط±طھ ط®ظˆط¯ع©ط§ط± ط°ط®غŒط±ظ‡ ط®ظˆط§ظ‡ط¯ ط´ط¯.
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
              {a.marked ? "âڑ‘ ط¨ط±ط¯ط§ط´طھظ† ط¹ظ„ط§ظ…طھ" : "âڑگ ط¹ظ„ط§ظ…طھâ€Œع¯ط°ط§ط±غŒ ط¨ط±ط§غŒ ط¨ط±ط±ط³غŒ"}
            </button>
          </div>

          <div className="mb-5 text-lg leading-9">{q.content}</div>
          {q.imageId && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={`/api/media/${q.imageId}`} alt="طھطµظˆغŒط± ط³ط¤ط§ظ„" className="mb-5 max-h-96 rounded-lg border border-slate-200" />
          )}

          <ul className="space-y-2" role="radiogroup" aria-label="ع¯ط²غŒظ†ظ‡â€Œظ‡ط§">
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
                â†’ ط³ط¤ط§ظ„ ظ‚ط¨ظ„غŒ
              </Button>
              <Button type="button" variant="secondary" disabled={index === questions.length - 1} onClick={() => setIndex(index + 1)}>
                ط³ط¤ط§ظ„ ط¨ط¹ط¯غŒ â†گ
              </Button>
            </div>
            <div className="flex items-center gap-3 text-sm">
              {a.selected !== null && (
                <button type="button" onClick={() => select(null)} className="text-slate-500 hover:text-red-600">
                  ظ¾ط§ع© ع©ط±ط¯ظ† ظ¾ط§ط³ط®
                </button>
              )}
              <span className={cn(syncError ? "text-red-600" : saved ? "text-emerald-600" : "text-slate-400")}>
                {syncError ? "ط°ط®غŒط±ظ‡â€Œظ†ط´ط¯ظ‡" : saved ? "âœ“ ظ¾ط§ط³ط® ط°ط®غŒط±ظ‡ ط´ط¯" : "ط°ط®غŒط±ظ‡ ظ¾ط§ط³ط®: ط®ظˆط¯ع©ط§ط±"}
              </span>
            </div>
          </div>
        </Card>

        <aside>
          <Card className="lg:sticky lg:top-24">
            <h2 className="mb-3 font-bold text-navy-900">ظ¾غŒظ…ط§غŒط´ ط³ط¤ط§ظ„ط§طھ</h2>
            <div className="grid grid-cols-5 gap-2">
              {questions.map((x, i) => {
                const st = answers[x.id];
                return (
                  <button
                    key={x.id}
                    type="button"
                    onClick={() => setIndex(i)}
                    aria-label={`ط³ط¤ط§ظ„ ${toFa(i + 1)}`}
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
                ط³ط¤ط§ظ„ط§طھ ظ¾ط§ط³ط®â€Œط¯ط§ط¯ظ‡â€Œط´ط¯ظ‡: <b className="text-blue-700">{toFa(answeredCount)}</b>
              </li>
              <li>
                ط³ط¤ط§ظ„ط§طھ ط¨ط¯ظˆظ† ظ¾ط§ط³ط®: <b>{toFa(questions.length - answeredCount)}</b>
              </li>
              <li>
                ط¹ظ„ط§ظ…طھâ€Œع¯ط°ط§ط±غŒâ€Œط´ط¯ظ‡: <b className="text-amber-600">{toFa(markedCount)}</b>
              </li>
            </ul>
          </Card>
        </aside>
      </div>

      {confirming && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby="finish-title">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <h2 id="finish-title" className="mb-2 text-lg font-bold text-navy-900">
              ظ¾ط§غŒط§ظ† ط¢ط²ظ…ظˆظ†
            </h2>
            <p className="text-sm text-slate-600">
              {questions.length - answeredCount > 0
                ? `${toFa(questions.length - answeredCount)} ط³ط¤ط§ظ„ ط¨ط¯ظˆظ† ظ¾ط§ط³ط® ظ…ط§ظ†ط¯ظ‡ ط§ط³طھ. `
                : ""}
              ظ¾ط³ ط§ط² ظ¾ط§غŒط§ظ† ط¢ط²ظ…ظˆظ† ط§ظ…ع©ط§ظ† طھط؛غŒغŒط± ظ¾ط§ط³ط®â€Œظ‡ط§ ظˆط¬ظˆط¯ ظ†ط¯ط§ط±ط¯. ط¢غŒط§ ظ…ط·ظ…ط¦ظ† ظ‡ط³طھغŒط¯طں
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setConfirming(false)} disabled={submitting}>
                ط§ط¯ط§ظ…ظ‡ ط¢ط²ظ…ظˆظ†
              </Button>
              <Button type="button" variant="success" onClick={() => void submit()} disabled={submitting}>
                {submitting ? "ط¯ط± ط­ط§ظ„ ط«ط¨طھ ظ†طھغŒط¬ظ‡â€¦" : "ظ¾ط§غŒط§ظ† ط¢ط²ظ…ظˆظ†"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
