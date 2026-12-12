// POST /api/avatar/session — start (or resume) an avatar session.
// Provider credentials are minted server-side; the browser only receives a short-lived session token.

import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAiAccess } from '@/lib/access';
import { successResponse, handleApiError } from '@/lib/api-helpers';
import { readJson } from '@/lib/api-input';
import { enforceRateLimit } from '@/lib/rate-limit';
import { ApiError } from '@/lib/api-error';
import { startAvatarSession } from '@/services/avatar';

const startSchema = z.object({
  characterSlug: z.string().min(1).max(100).regex(/^[a-z0-9-]+$/),
  resumeSessionId: z.string().uuid().optional(),
  replaceExisting: z.boolean().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const user = await requireAiAccess();
    enforceRateLimit(`avatar:start:${user.id}`, 6, 60_000);

    const parsed = startSchema.safeParse(await readJson(request));
    if (!parsed.success) throw new ApiError('VALIDATION_ERROR', 'Invalid request.', 400);

    const session = await startAvatarSession(user.id, parsed.data.characterSlug, {
      resumeSessionId: parsed.data.resumeSessionId,
      replaceExisting: parsed.data.replaceExisting,
    });
    return successResponse(session, session.resumed ? 'Avatar session resumed' : 'Avatar session started', 201);
  } catch (err) {
    return handleApiError(err);
  }
}
