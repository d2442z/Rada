"use client";

import { useState, useTransition } from "react";
import { setBookmarkAction } from "@/app/actions/bookmarks";
import { cn } from "@/components/ui";

export function BookmarkButton({ questionId, initial }: { questionId: number; initial: boolean }) {
  const [on, setOn] = useState(initial);
  const [pending, start] = useTransition();
  const label = on ? "حذف از علاقه‌مندی‌ها" : "افزودن به علاقه‌مندی‌ها";
  return (
    <button
      type="button"
      disabled={pending}
      aria-pressed={on}
      title={label}
      onClick={() => {
        const next = !on;
        setOn(next);
        start(async () => {
          const r = await setBookmarkAction(questionId, next);
          if (!r.ok) setOn(!next);
        });
      }}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm transition-colors",
        on ? "border-amber-300 bg-amber-50 text-amber-700" : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50",
      )}
    >
      <span aria-hidden>{on ? "★" : "☆"}</span>
      {label}
    </button>
  );
}
