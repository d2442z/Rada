import "server-only";
import { headers } from "next/headers";

/**
 * In-memory fixed-window rate limiter. Adequate for a single-instance
 * deployment; swap the Map for Redis when scaling horizontally.
 */
type Bucket = { count: number; resetAt: number };
const g = globalThis as typeof globalThis & { __rl?: Map<string, Bucket> };
const buckets = (g.__rl ??= new Map<string, Bucket>());

export function rateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  if (buckets.size > 5000) {
    for (const [k, b] of buckets) if (b.resetAt < now) buckets.delete(k);
  }
  const b = buckets.get(key);
  if (!b || b.resetAt < now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, retryAfterSec: 0 };
  }
  b.count++;
  if (b.count > limit) return { ok: false, retryAfterSec: Math.ceil((b.resetAt - now) / 1000) };
  return { ok: true, retryAfterSec: 0 };
}

export async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "local";
}

export const RATE_LIMIT_MESSAGE = "تعداد تلاش‌های شما بیش از حد مجاز است. لطفاً چند دقیقه بعد دوباره تلاش کنید.";
