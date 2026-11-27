/**
 * Central localization helpers. All user-facing formatting (digits, dates,
 * percentages, money) goes through this module so the UI stays consistent.
 * Dates are stored as UTC timestamps and only converted to Solar Hijri here.
 */

const faNumber = new Intl.NumberFormat("fa-IR", { maximumFractionDigits: 2 });

export function toFa(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "number") return faNumber.format(value);
  return value.replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
}

const dateFmt = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
  year: "numeric",
  month: "long",
  day: "numeric",
  timeZone: "Asia/Tehran",
});
const dateTimeFmt = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
  year: "numeric",
  month: "long",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "Asia/Tehran",
});
const yearFmt = new Intl.DateTimeFormat("en-US-u-ca-persian-nu-latn", {
  year: "numeric",
  timeZone: "Asia/Tehran",
});

export function formatDate(d: Date | string | null | undefined): string {
  if (!d) return "—";
  return dateFmt.format(new Date(d));
}

export function formatDateTime(d: Date | string | null | undefined): string {
  if (!d) return "—";
  return dateTimeFmt.format(new Date(d));
}

/** Current Solar Hijri year as a number (e.g. 1404). */
export function currentJalaliYear(): number {
  const parts = yearFmt.formatToParts(new Date());
  const y = parts.find((p) => p.type === "year")?.value ?? "1404";
  return parseInt(y, 10) || 1404;
}

/** Percentage stored as integer x100 -> "۸۵٫۵٪" */
export function formatPercentX100(value: number | null | undefined): string {
  if (value === null || value === undefined) return "—";
  return `${toFa(value / 100)}٪`;
}

export function formatPercent(value: number): string {
  return `${toFa(Math.round(value * 10) / 10)}٪`;
}

export function formatToman(amount: number): string {
  return `${toFa(amount)} تومان`;
}

/** mm:ss or h:mm:ss in Persian digits (24h-style clock). */
export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => n.toString().padStart(2, "0");
  const raw = h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
  return toFa(raw);
}

export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const parts: string[] = [];
  if (h) parts.push(`${toFa(h)} ساعت`);
  if (m) parts.push(`${toFa(m)} دقیقه`);
  if (!h && !m) parts.push(`${toFa(sec)} ثانیه`);
  return parts.join(" و ");
}

/** Convert Persian / Arabic-Indic digits to Latin digits (for parsing user input). */
export function normalizeDigits(input: string): string {
  return input
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
}

export const DIFFICULTY_LABELS: Record<string, string> = {
  easy: "آسان",
  medium: "متوسط",
  hard: "سخت",
};

export const EXAM_TYPE_LABELS: Record<string, string> = {
  official: "کنکور سراسری",
  mock: "آزمون آزمایشی",
  practice: "تمرینی",
};

export const ROLE_LABELS: Record<string, string> = {
  candidate: "داوطلب",
  admin: "مدیر سامانه",
};

export const STATUS_LABELS: Record<string, string> = {
  draft: "پیش‌نویس",
  published: "منتشرشده",
  in_progress: "در حال برگزاری",
  submitted: "پایان‌یافته",
  expired: "پایان‌یافته (اتمام زمان)",
};

export const DIFFICULTIES = ["easy", "medium", "hard"] as const;
export const EXAM_TYPES = ["official", "mock", "practice"] as const;
