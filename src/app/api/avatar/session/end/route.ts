// POST /api/avatar/session/end — ends a session. Safe for navigator.sendBeacon (idempotent).
// Billing is computed from server timestamps; any client-sent duration is ignored.

import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/auth';
import { successResponse, handleApiError } from '@/lib/api-helpers';
import { readJson } from '@/lib/api-input';
import { enforceRateLimit } from '@/lib/rate-limit';
import { ApiError } from '@/lib/api-error';
import { endAvatarSession } from '@/services/avatar';

const schema = z.object({ sessionId: z.string().uuid() });

export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth();
    enforceRateLimit(`avatar:end:${user.id}`, 20, 60_000);
    const parsed = schema.safeParse(await readJson(request));
    if (!parsed.success) throw new ApiError('VALIDATION_ERROR', 'Invalid request.', 400);
    const r = await endAvatarSession(user.id, parsed.data.sessionId, 'user');
    return successResponse({ sessionId: parsed.data.sessionId, ...r }, 'Session ended');
  } catch (err) {
    return handleApiError(err);
  }
}
