// =============================================================
// src/app/api/voice/tts/route.ts
// Direct Text-to-Speech API
// =============================================================

import { NextRequest } from 'next/server';
import { requireAiAccess } from '@/lib/access';
import { successResponse, errorResponse, handleApiError } from '@/lib/api-helpers';
import { getVoiceProfile, synthesizeSpeech } from '@/services/voice';

export async function POST(request: NextRequest) {
  try {
    await requireAiAccess();
    const body = await request.json();
    const { text, characterSlug, emotion } = body;

    if (!text || typeof text !== 'string') {
      return errorResponse('text is required', 400);
    }

    if (!characterSlug || typeof characterSlug !== 'string') {
      return errorResponse('characterSlug is required', 400);
    }

    const voiceProfile = getVoiceProfile(characterSlug);
    const result = await synthesizeSpeech({
      text,
      voiceProfile,
      emotion,
    });

    return successResponse(
      {
        audioBase64: result.audioBuffer.toString('base64'),
        mimeType: result.mimeType,
        provider: result.provider,
        latencyMs: result.latencyMs,
        isDev: result.isDev,
      },
      'Speech synthesized'
    );
  } catch (err) {
    return handleApiError(err);
  }
}
