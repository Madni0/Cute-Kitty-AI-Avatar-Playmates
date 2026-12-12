// POST /api/avatar/actions/report — the browser reports what happened to a dispatched client command
// (interrupt / camera). Only the session owner can report, and each action can be finalised once.

import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/auth';
import { successResponse, handleApiError } from '@/lib/api-helpers';
import { readJson } from '@/lib/api-input';
import { enforceRateLimit } from '@/lib/rate-limit';
import { ApiError } from '@/lib/api-error';
import { reportActionResult } from '@/services/avatar/actions';

const schema = z
  .object({
    sessionId: z.string().uuid(),
    logId: z.string().uuid(),
    status: z.enum(['executed', 'failed']),
    error: z.string().max(300).optional(),
  })
  .strict();

export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth();
    enforceRateLimit(`avatar:actreport:${user.id}`, 60, 60_000);
    const parsed = schema.safeParse(await readJson(request));
    if (!parsed.success) throw new ApiError('VALIDATION_ERROR', 'Invalid request.', 400);
    const { sessionId, logId, status, error } = parsed.data;
    return successResponse(await reportActionResult(user.id, sessionId, logId, status, error));
  } catch (err) {
    return handleApiError(err);
  }
}
