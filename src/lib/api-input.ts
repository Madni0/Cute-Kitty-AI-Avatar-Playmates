// =============================================================
// src/lib/api-input.ts
// Safe request-body helpers.
// =============================================================

import { ApiError } from './api-error';

export async function readJson(request: Request, maxBytes = 64 * 1024): Promise<unknown> {
  const len = Number(request.headers.get('content-length') ?? 0);
  if (len > maxBytes) throw new ApiError('VALIDATION_ERROR', 'Request body too large.', 413);
  try {
    return await request.json();
  } catch {
    throw new ApiError('VALIDATION_ERROR', 'Request body must be valid JSON.', 400);
  }
}

/**
 * Best-effort client IP for rate limiting. Only meaningful behind a trusted proxy that sets
 * x-forwarded-for; otherwise clients can spoof it. Falls back to a shared bucket.
 */
export function clientIp(request: Request): string {
  const fwd = request.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim().slice(0, 64) || 'unknown';
  return request.headers.get('x-real-ip')?.slice(0, 64) || 'unknown';
}
