// POST /api/avatar/turn — one conversational turn through the existing voice + personality pipeline.
// The character is taken from the server-side session, never from the request.

import { NextRequest } from 'next/server';
import { requireAiAccess } from '@/lib/access';
import { successResponse, handleApiError } from '@/lib/api-helpers';
import { enforceRateLimit } from '@/lib/rate-limit';
import { ApiError } from '@/lib/api-error';
import { processAvatarTurn, processAvatarGreeting } from '@/services/avatar';

const MAX_AUDIO_BYTES = 5 * 1024 * 1024;
const MAX_TEXT_CHARS = 2000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ALLOWED_AUDIO = ['audio/webm', 'audio/ogg', 'audio/mp4', 'audio/mpeg', 'audio/wav', 'audio/x-wav'];

export async function POST(request: NextRequest) {
  try {
    const user = await requireAiAccess();
    enforceRateLimit(`avatar:turn:${user.id}`, 30, 60_000);

    const contentType = request.headers.get('content-type') || '';
    if (!contentType.includes('multipart/form-data')) {
      throw new ApiError('VALIDATION_ERROR', 'Expected multipart/form-data.', 415);
    }

    const form = await request.formData();
    const sessionId = String(form.get('sessionId') ?? '');
    if (!UUID.test(sessionId)) throw new ApiError('VALIDATION_ERROR', 'Invalid sessionId.', 400);

    if (form.get('kind') === 'greeting') {
      return successResponse(await processAvatarGreeting(user.id, sessionId));
    }

    const rawText = form.get('text');
    const text = typeof rawText === 'string' ? rawText.trim() : '';
    if (text.length > MAX_TEXT_CHARS) throw new ApiError('VALIDATION_ERROR', 'Message too long.', 400);

    let audioBuffer: Buffer | undefined;
    let mimeType: string | undefined;
    const audio = form.get('audio');
    if (audio instanceof File && audio.size > 0) {
      const baseType = audio.type.split(';')[0].trim().toLowerCase();
      if (!ALLOWED_AUDIO.includes(baseType)) throw new ApiError('VALIDATION_ERROR', 'Unsupported audio type.', 415);
      if (audio.size > MAX_AUDIO_BYTES) throw new ApiError('VALIDATION_ERROR', 'Audio clip too large.', 413);
      audioBuffer = Buffer.from(await audio.arrayBuffer());
      mimeType = baseType;
    }

    if (!text && !audioBuffer) throw new ApiError('VALIDATION_ERROR', 'Send speech audio or text.', 400);

    const result = await processAvatarTurn(user.id, { sessionId, text: text || undefined, audioBuffer, mimeType });
    return successResponse(result, 'Avatar turn processed');
  } catch (err) {
    return handleApiError(err);
  }
}
