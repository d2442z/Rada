import { toFa } from "@/lib/fa";
import { ProgressBar } from "@/components/ui";

/** Accessible SVG donut (RTL-agnostic). */
export function Donut({
  parts,
}: {
  parts: { label: string; value: number; color: string }[];
}) {
  const total = parts.reduce((s, p) => s + p.value, 0);
  const r = 52;
  const c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <div className="flex flex-wrap items-center gap-6">
      <svg viewBox="0 0 140 140" className="h-36 w-36 -rotate-90" role="img" aria-label="نمودار پاسخ‌ها">
        <circle cx="70" cy="70" r={r} fill="none" stroke="#e2e8f0" strokeWidth="18" />
        {total > 0 &&
          parts.map((p) => {
            const len = (p.value / total) * c;
            const el = (
              <circle
                key={p.label}
                cx="70"
                cy="70"
                r={r}
                fill="none"
                stroke={p.color}
                strokeWidth="18"
                strokeDasharray={`${len} ${c - len}`}
                strokeDashoffset={-offset}
              />
            );
            offset += len;
            return el;
          })}
      </svg>
      <ul className="space-y-1.5 text-sm">
        {parts.map((p) => (
          <li key={p.label} className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-sm" style={{ background: p.color }} />
            <span className="text-slate-600">{p.label}:</span>
            <span className="font-medium">{toFa(p.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Vertical bars, one per exam (oldest first -> newest last, laid out right-to-left). */
export function ScoreBars({ items }: { items: { label: string; value: number }[] }) {
  return (
    <div className="flex h-44 items-end gap-2" role="img" aria-label="نمودار نتایج آزمون‌ها">
      {items.map((it, i) => {
        const v = Math.max(0, Math.min(100, it.value));
        return (
          <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1" title={it.label}>
            <span className="text-[11px] text-slate-500">{toFa(Math.round(it.value))}</span>
            <div
              className={`w-full max-w-8 rounded-t ${it.value >= 50 ? "bg-emerald-500" : it.value >= 25 ? "bg-blue-500" : "bg-red-400"}`}
              style={{ height: `${Math.max(v, 3)}%` }}
            />
          </div>
        );
      })}
    </div>
  );
}

export function PerformanceList({
  rows,
}: {
  rows: { name: string; total: number; correct: number; wrong: number }[];
}) {
  return (
    <ul className="space-y-4">
      {rows.map((r) => {
        const pct = r.total ? (r.correct / r.total) * 100 : 0;
        return (
          <li key={r.name}>
            <div className="mb-1 flex items-center justify-between gap-2 text-sm">
              <span className="font-medium text-navy-900">{r.name}</span>
              <span className="text-xs text-slate-500">
                {toFa(r.correct)} صحیح از {toFa(r.total)} — {toFa(Math.round(pct))}٪
              </span>
            </div>
            <ProgressBar value={pct} tone={pct >= 50 ? "green" : pct >= 25 ? "blue" : "red"} />
          </li>
        );
      })}
    </ul>
  );
}
