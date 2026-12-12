// =============================================================
// src/app/api/voice/chat/route.ts
// Voice Chat Turn API — STT -> AI Engine -> Emotion -> TTS
// =============================================================

import { NextRequest } from 'next/server';
import { requireAiAccess } from '@/lib/access';
import { successResponse, errorResponse, handleApiError } from '@/lib/api-helpers';
import { processVoiceTurn } from '@/services/voice';

export async function POST(request: NextRequest) {
  try {
    const user = await requireAiAccess();
    const contentType = request.headers.get('content-type') || '';

    let characterSlug = '';
    let conversationId: string | undefined;
    let text: string | undefined;
    let mode: string | undefined;
    let audioBuffer: Buffer | undefined;
    let mimeType = 'audio/webm';

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      characterSlug = (formData.get('characterSlug') as string) || '';
      conversationId = (formData.get('conversationId') as string) || undefined;
      text = (formData.get('text') as string) || undefined;
      mode = (formData.get('mode') as string) || undefined;

      const audioFile = formData.get('audio') as File | null;
      if (audioFile) {
        mimeType = audioFile.type || 'audio/webm';
        const arrayBuf = await audioFile.arrayBuffer();
        audioBuffer = Buffer.from(arrayBuf);
      }
    } else {
      const body = await request.json();
      characterSlug = body.characterSlug || '';
      conversationId = body.conversationId;
      text = body.text;
      mode = body.mode;

      if (body.audioBase64) {
        audioBuffer = Buffer.from(body.audioBase64, 'base64');
        mimeType = body.mimeType || 'audio/webm';
      }
    }

    if (!characterSlug) {
      return errorResponse('characterSlug is required', 400);
    }

    if (!text && (!audioBuffer || audioBuffer.length === 0)) {
      return errorResponse('Either speech audio or text transcript is required', 400);
    }

    const result = await processVoiceTurn(user.id, {
      characterSlug,
      conversationId,
      text,
      mode,
      audioBuffer,
      mimeType,
    });

    return successResponse(result, 'Voice turn processed');
  } catch (err) {
    return handleApiError(err);
  }
}
