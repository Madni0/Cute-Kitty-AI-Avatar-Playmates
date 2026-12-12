// =============================================================
// src/app/api/voice/session/route.ts
// Voice Session API — Start & End Voice Sessions
// =============================================================

import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { requireAiAccess } from '@/lib/access';
import { successResponse, errorResponse, handleApiError } from '@/lib/api-helpers';
import { startVoiceSession, endVoiceSession } from '@/services/voice';

export async function POST(request: NextRequest) {
  try {
    const user = await requireAiAccess();
    const body = await request.json();
    const { characterSlug } = body;

    if (!characterSlug || typeof characterSlug !== 'string') {
      return errorResponse('characterSlug is required', 400);
    }

    const session = await startVoiceSession(user.id, characterSlug);
    return successResponse(session, 'Voice session started', 201);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await requireAuth();
    const body = await request.json();
    const { sessionId, durationSeconds = 0, messageCount = 0 } = body;

    if (!sessionId || typeof sessionId !== 'string') {
      return errorResponse('sessionId is required', 400);
    }

    await endVoiceSession(sessionId, user.id, Number(durationSeconds), Number(messageCount));
    return successResponse({ sessionId, status: 'completed' }, 'Voice session ended');
  } catch (err) {
    return handleApiError(err);
  }
}
