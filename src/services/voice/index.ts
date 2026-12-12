// =============================================================
// src/services/voice/index.ts
// Real-Time Voice Engine Coordinator — Cute Kitty
// =============================================================

import { prisma } from '@/lib/db';
import { ApiError } from '@/lib/api-error';
import { resolvePersonality } from '@/services/ai/personality-store';
import { BLOCKED_MESSAGE, logModeration, screenTranscript } from '@/services/moderation';
import { generateSystemPrompt } from '@/services/ai/prompt-generator';
import { chatCompletion, type AIMessage } from '@/services/ai';
import { detectEmotionRuleBased } from '@/services/ai/emotion';
import { getVoiceProfile } from './voices';
import { transcribeAudio } from './stt';
import { synthesizeSpeech, ttsHonorsRate } from './tts';
import { buildPreferenceSection, resolveEffective, voiceRateMultiplier } from '@/services/personalization';
import { isMemoryEnabled } from '@/services/ai/memory';
import type { VoiceTurnRequest, VoiceTurnResponse } from './types';

export * from './types';
export * from './voices';
export * from './stt';
export * from './tts';
export * from './session';

/**
 * Execute a complete voice turn:
 * Speech Input -> STT -> Phase 05 AI Personality -> Emotion Modulation -> TTS -> Audio Output
 */
export async function processVoiceTurn(
  userId: string,
  request: VoiceTurnRequest
): Promise<VoiceTurnResponse> {
  const turnStartTime = Date.now();
  let userTranscript = request.text?.trim() ?? '';
  let sttLatencyMs = 0;

  // 1. Transcribe audio if buffer provided
  if (!userTranscript && request.audioBuffer && request.audioBuffer.length > 0) {
    const sttResult = await transcribeAudio({
      audioBuffer: request.audioBuffer,
      mimeType: request.mimeType || 'audio/webm',
    });
    userTranscript = sttResult.text;
    sttLatencyMs = sttResult.latencyMs;
  }

  if (!userTranscript) {
    // Never invent user speech. No transcript means nothing was understood.
    throw new ApiError('VALIDATION_ERROR', 'No speech was detected. Please try again.', 422);
  }

  // 2. Fetch Character & Personality configuration
  const character = await prisma.character.findUnique({
    where: { slug: request.characterSlug },
  });

  if (!character) {
    throw new Error(`Character "${request.characterSlug}" not found`);
  }
  if (character.status === 'DISABLED') {
    throw new ApiError('CHARACTER_DISABLED', 'This character is currently unavailable.', 403);
  }

  const verdict = screenTranscript(userTranscript);
  if (verdict.action === 'block') {
    await logModeration({ userId, surface: 'voice', direction: 'input', category: verdict.category, action: 'blocked' });
    throw new ApiError('CONTENT_BLOCKED', BLOCKED_MESSAGE, 422);
  }

  const personality = await resolvePersonality(request.characterSlug);
  if (!personality) {
    throw new Error(`Personality config for "${request.characterSlug}" not found`);
  }

  // 3. Find or Create Active Conversation
  let conversationId = request.conversationId;
  if (!conversationId) {
    let existingConv = await prisma.conversation.findFirst({
      where: {
        userId,
        characterId: character.id,
      },
      orderBy: { updatedAt: 'desc' },
    });

    if (!existingConv) {
      existingConv = await prisma.conversation.create({
        data: {
          userId,
          characterId: character.id,
          title: `Voice Chat with ${character.displayName}`,
        },
      });
    }
    conversationId = existingConv.id;
  }

  // 4. Record User Message in Conversation History
  await prisma.conversationMessage.create({
    data: {
      conversationId,
      role: 'USER',
      content: userTranscript,
    },
  });

  // 5. Fetch Recent Messages for Context
  const recentMessages = await prisma.conversationMessage.findMany({
    where: { conversationId },
    orderBy: { createdAt: 'desc' },
    take: 8,
  });

  const history: AIMessage[] = recentMessages.reverse().map((m) => ({
    role: m.role.toLowerCase() as 'user' | 'assistant',
    content: m.content,
  }));

  // 6. Generate System Prompt (admin personality + user preferences + live context; safety rules stay last)
  const eff = await resolveEffective(userId, character.id, request.characterSlug, await isMemoryEnabled(userId));
  const systemPrompt = generateSystemPrompt({
    preferenceSection: buildPreferenceSection(eff.directives),
    character: personality,
    conversationMode: ((request.extras?.conversationMode ?? request.mode) as any) || 'friendly',
    messageCount: recentMessages.length,
    actionContext: request.extras?.actionContext,
  });

  const aiMessages: AIMessage[] = [
    { role: 'system', content: systemPrompt },
    ...history,
  ];

  // 7. Generate AI Personality Response
  const aiStartTime = Date.now();
  const aiResponse = await chatCompletion(aiMessages, {
    temperature: 0.85,
    maxTokens: Math.min(250, eff.maxTokens), // Keep voice responses concise and punchy for fast streaming
  });
  const aiLatencyMs = Date.now() - aiStartTime;

  // 8. Emotion Classification
  const emotionAnalysis = detectEmotionRuleBased(aiResponse.content);

  // 9. Record Assistant Message in DB with emotion metadata
  await prisma.conversationMessage.create({
    data: {
      conversationId,
      role: 'ASSISTANT',
      content: aiResponse.content,
      metadata: {
        voiceTurn: true,
        emotion: emotionAnalysis as any,
        ...(request.extras?.messageMetadata as Record<string, any> | undefined),
      },
    },
  });

  // Touch conversation timestamp
  await prisma.conversation.update({
    where: { id: conversationId },
    data: { updatedAt: new Date() },
  });

  // 10. Synthesize Speech Audio (TTS)
  const voiceProfile = getVoiceProfile(request.characterSlug);
  const ttsStartTime = Date.now();
  const ttsResult = await synthesizeSpeech({
    text: aiResponse.content,
    voiceProfile,
    emotion:
      emotionAnalysis.emotion === 'neutral' && request.extras?.ttsEmotionHint
        ? request.extras.ttsEmotionHint
        : emotionAnalysis.emotion,
    rateMultiplier:
      request.extras?.ttsRateMultiplier ?? (ttsHonorsRate(voiceProfile) ? voiceRateMultiplier(eff.voiceRate) : undefined),
  });
  const ttsLatencyMs = Date.now() - ttsStartTime;

  const totalLatencyMs = Date.now() - turnStartTime;

  return {
    conversationId,
    userTranscript,
    aiResponseText: aiResponse.content,
    audioBase64: ttsResult.audioBuffer.toString('base64'),
    audioMimeType: ttsResult.mimeType,
    emotion: {
      label: emotionAnalysis.emotion,
      intensity: emotionAnalysis.intensity,
      expression: emotionAnalysis.expression,
      suggestedAction: emotionAnalysis.suggestedAction,
    },
    metrics: {
      sttLatencyMs,
      aiLatencyMs,
      ttsLatencyMs,
      totalLatencyMs,
      provider: ttsResult.provider,
      isDev: ttsResult.isDev,
    },
  };
}
