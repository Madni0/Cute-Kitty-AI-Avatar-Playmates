// =============================================================
// src/app/api/voice/stt/route.ts
// Direct Speech-to-Text API
// =============================================================

import { NextRequest } from 'next/server';
import { requireAiAccess } from '@/lib/access';
import { successResponse, errorResponse, handleApiError } from '@/lib/api-helpers';
import { transcribeAudio } from '@/services/voice';

export async function POST(request: NextRequest) {
  try {
    await requireAiAccess();
    const formData = await request.formData();
    const audioFile = formData.get('audio') as File | null;
    const language = (formData.get('language') as string) || undefined;

    if (!audioFile) {
      return errorResponse('Audio file is required', 400);
    }

    const arrayBuffer = await audioFile.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const result = await transcribeAudio({
      audioBuffer: buffer,
      mimeType: audioFile.type || 'audio/webm',
      language,
    });

    return successResponse(result, 'Audio transcribed');
  } catch (err) {
    return handleApiError(err);
  }
}
