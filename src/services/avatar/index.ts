// =============================================================
// src/services/avatar/index.ts
// Voice-to-avatar pipeline (Phase 07.1 + Phase 08 action engine):
//
//   user speech -> STT -> command interpretation -> parameter validation
//   -> character personality context -> provider capability check
//   -> supported action execution -> AI reply -> TTS -> (browser) provider avatar
//   -> conversation history (with action metadata)
//
// If a real stage (AI, STT, TTS) is not configured the turn FAILS with a clear error.
// Nothing is faked: no dev tone audio, no invented transcripts, no pretend gestures.
// =============================================================

import { ApiError } from '@/lib/api-error';
import { processVoiceTurn } from '@/services/voice';
import { getVoiceProfile } from '@/services/voice/voices';
import { isSTTConfigured, transcribeAudio } from '@/services/voice/stt';
import { isTTSConfigured, synthesizeSpeech } from '@/services/voice/tts';
import { isAIConfigured } from '@/services/ai';
import { resolvePersonality } from '@/services/ai/personality-store';
import { BLOCKED_MESSAGE, logModeration, screenTranscript } from '@/services/moderation';
import { assertSessionForTurn, recordTurn } from './session';
import { planActionsForUtterance } from './actions/service';
import type { AvatarTurnResult } from './types';

export * from './types';
export * from './avatars';
export * from './session';
export * from './plans';

export interface AvatarTurnInput {
  sessionId: string;
  text?: string;
  audioBuffer?: Buffer;
  mimeType?: string;
}

export async function processAvatarTurn(userId: string, input: AvatarTurnInput): Promise<AvatarTurnResult> {
  const started = Date.now();
  const { characterSlug } = await assertSessionForTurn(userId, input.sessionId);

  const hasAudio = Boolean(input.audioBuffer && input.audioBuffer.length > 0);
  if (hasAudio && !isSTTConfigured()) {
    throw new ApiError('STT_NOT_CONFIGURED', 'No speech-recognition provider is configured.', 503);
  }

  // 1. Speech recognition (real provider only; never a fabricated transcript).
  let transcript = input.text?.trim() ?? '';
  let sttLatencyMs = 0;
  if (!transcript && hasAudio) {
    const stt = await transcribeAudio({ audioBuffer: input.audioBuffer!, mimeType: input.mimeType || 'audio/webm' });
    transcript = stt.text.trim();
    sttLatencyMs = stt.latencyMs;
  }
  if (!transcript) throw new ApiError('VALIDATION_ERROR', 'No speech was detected. Please try again.', 422);

  const verdict = screenTranscript(transcript);
  if (verdict.action === 'block') {
    await logModeration({ userId, surface: 'avatar', direction: 'input', category: verdict.category, action: 'blocked' });
    throw new ApiError('CONTENT_BLOCKED', BLOCKED_MESSAGE, 422);
  }

  // 2-5. Interpret -> validate -> character context -> capability check -> execute (persisted + logged).
  const turn = await planActionsForUtterance(userId, input.sessionId, transcript);
  const actions = turn.outcomes.map((o) => ({
    logId: o.logId,
    actionId: o.actionId,
    name: o.name,
    status: o.status,
    message: o.message,
    clientCommand: o.clientCommand,
  }));
  const interaction = {
    mode: turn.plan.state.mode,
    mood: turn.plan.state.mood,
    paceLevel: turn.plan.state.paceLevel,
  };
  const commandDetected = turn.interpretation.requests.length > 0;

  // A bare "stop talking" needs no reply: just interrupt.
  if (turn.skipAi) {
    await recordTurn(input.sessionId);
    return {
      userTranscript: transcript,
      aiResponseText: '',
      audioBase64: '',
      audioMimeType: '',
      tone: { label: 'neutral', intensity: 'low' },
      metrics: { sttLatencyMs, aiLatencyMs: 0, ttsLatencyMs: 0, totalLatencyMs: Date.now() - started },
      commandDetected,
      actions,
      interaction,
      responseSkipped: true,
    };
  }

  if (!isAIConfigured()) {
    throw new ApiError('AI_NOT_CONFIGURED', 'No AI provider is configured; the character cannot reply.', 503);
  }
  if (!isTTSConfigured(getVoiceProfile(characterSlug))) {
    throw new ApiError('TTS_NOT_CONFIGURED', 'No text-to-speech provider is configured for this character.', 503);
  }

  // 6. AI reply + voice, with the action context, mode and pace applied.
  const voice = await processVoiceTurn(userId, {
    characterSlug,
    text: transcript,
    extras: {
      conversationMode: turn.plan.conversationMode,
      actionContext: turn.plan.actionContext,
      ttsRateMultiplier: turn.plan.rateMultiplier,
      ttsEmotionHint: turn.plan.ttsEmotionHint,
      messageMetadata: {
        mode: turn.plan.state.mode,
        actions: turn.outcomes.map((o) => ({ actionId: o.actionId, status: o.status })),
      },
    },
  });

  await recordTurn(input.sessionId);

  return {
    userTranscript: voice.userTranscript,
    aiResponseText: voice.aiResponseText,
    audioBase64: voice.audioBase64,
    audioMimeType: voice.audioMimeType,
    tone: { label: voice.emotion.label, intensity: voice.emotion.intensity },
    metrics: {
      sttLatencyMs,
      aiLatencyMs: voice.metrics.aiLatencyMs,
      ttsLatencyMs: voice.metrics.ttsLatencyMs,
      totalLatencyMs: Date.now() - started,
    },
    commandDetected,
    actions,
    interaction,
  };
}

/** The character speaks its configured greeting. No fake user message is created. */
export async function processAvatarGreeting(userId: string, sessionId: string) {
  const { characterSlug } = await assertSessionForTurn(userId, sessionId);
  const personality = await resolvePersonality(characterSlug);
  if (!personality?.greeting) {
    throw new ApiError('VALIDATION_ERROR', 'This character has no greeting configured.', 422);
  }
  const voice = getVoiceProfile(characterSlug);
  if (!isTTSConfigured(voice)) {
    throw new ApiError('TTS_NOT_CONFIGURED', 'No text-to-speech provider is configured for this character.', 503);
  }
  const tts = await synthesizeSpeech({ text: personality.greeting, voiceProfile: voice });
  return {
    aiResponseText: personality.greeting,
    audioBase64: tts.audioBuffer.toString('base64'),
    audioMimeType: tts.mimeType,
  };
}
