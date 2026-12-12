// =============================================================
// src/lib/rate-limit.ts
// Fixed-window in-memory rate limiter.
// LIMITATION: state is per server process. With more than one instance
// (or serverless), use a shared store (e.g. Redis) instead.
// =============================================================

import { ApiError } from './api-error';

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();
let lastSweep = 0;

function sweep(now: number) {
  if (now - lastSweep < 60_000) return;
  lastSweep = now;
  for (const [k, b] of buckets) {
    if (b.resetAt <= now) buckets.delete(k);
  }
}

export interface RateLimitResult {
  ok: boolean;
  remaining: number;
  retryAfterSec: number;
}

export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
  now: number = Date.now()
): RateLimitResult {
  sweep(now);
  const b = buckets.get(key);
  if (!b || b.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, remaining: limit - 1, retryAfterSec: 0 };
  }
  if (b.count >= limit) {
    return { ok: false, remaining: 0, retryAfterSec: Math.ceil((b.resetAt - now) / 1000) };
  }
  b.count += 1;
  return { ok: true, remaining: limit - b.count, retryAfterSec: 0 };
}

/** Throws ApiError(RATE_LIMITED, 429) when the limit is exceeded. */
export function enforceRateLimit(key: string, limit: number, windowMs: number): void {
  const r = checkRateLimit(key, limit, windowMs);
  if (!r.ok) {
    throw new ApiError('RATE_LIMITED', `Too many requests. Retry in ${r.retryAfterSec}s.`, 429, {
      retryAfterSec: r.retryAfterSec,
    });
  }
}

/** Test helper. */
export function _resetRateLimits() {
  buckets.clear();
}
