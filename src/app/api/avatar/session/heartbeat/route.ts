// POST /api/avatar/session/heartbeat — keeps a session alive. Server clock is authoritative.

import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/auth';
import { successResponse, handleApiError } from '@/lib/api-helpers';
import { readJson } from '@/lib/api-input';
import { enforceRateLimit } from '@/lib/rate-limit';
import { ApiError } from '@/lib/api-error';
import { heartbeat } from '@/services/avatar';

const schema = z.object({ sessionId: z.string().uuid() });

export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth();
    enforceRateLimit(`avatar:hb:${user.id}`, 20, 60_000);
    const parsed = schema.safeParse(await readJson(request));
    if (!parsed.success) throw new ApiError('VALIDATION_ERROR', 'Invalid request.', 400);
    return successResponse(await heartbeat(user.id, parsed.data.sessionId));
  } catch (err) {
    return handleApiError(err);
  }
}
