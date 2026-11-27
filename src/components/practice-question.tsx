"use client";

import { useState, type ReactNode } from "react";
import { Button, cn } from "@/components/ui";
import { toFa } from "@/lib/fa";

/** Practice mode for the question bank: pick an option, then reveal the answer. */
export function PracticeQuestion({
  options,
  correctPosition,
  explanation,
}: {
  options: { position: number; content: ReactNode }[];
  correctPosition: number;
  explanation: ReactNode | null;
}) {
  const [selected, setSelected] = useState<number | null>(null);
  const [revealed, setRevealed] = useState(false);

  return (
    <div>
      <ul className="space-y-2">
        {options.map((o) => {
          const isCorrect = revealed && o.position === correctPosition;
          const isWrong = revealed && selected === o.position && o.position !== correctPosition;
          return (
            <li key={o.position}>
              <button
                type="button"
                disabled={revealed}
                onClick={() => setSelected(o.position)}
                aria-pressed={selected === o.position}
                className={cn(
                  "flex w-full items-start gap-3 rounded-lg border p-3 text-start transition-colors",
                  isCorrect && "border-emerald-500 bg-emerald-50",
                  isWrong && "border-red-400 bg-red-50",
                  !isCorrect && !isWrong && selected === o.position && "border-blue-600 bg-blue-50",
                  !isCorrect && !isWrong && selected !== o.position && "border-slate-200 bg-white hover:bg-slate-50",
                )}
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-current text-sm">
                  {toFa(o.position)}
                </span>
                <span className="min-w-0 flex-1">{o.content}</span>
                {isCorrect && <span className="text-sm font-medium text-emerald-700">پاسخ صحیح</span>}
                {isWrong && <span className="text-sm font-medium text-red-600">پاسخ شما</span>}
              </button>
            </li>
          );
        })}
      </ul>
      <div className="mt-4">
        {!revealed ? (
          <Button type="button" onClick={() => setRevealed(true)}>
            مشاهده پاسخ صحیح
          </Button>
        ) : (
          <div className="space-y-3 animate-fade-up">
            <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
              پاسخ صحیح: گزینه {toFa(correctPosition)}
              {selected !== null && (selected === correctPosition ? " — پاسخ شما درست بود." : " — پاسخ شما نادرست بود.")}
            </p>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <h3 className="mb-2 font-bold text-navy-900">پاسخ تشریحی</h3>
              {explanation ?? <p className="text-sm text-slate-500">برای این سؤال پاسخ تشریحی ثبت نشده است.</p>}
            </div>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setRevealed(false);
                setSelected(null);
              }}
            >
              تلاش دوباره
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
