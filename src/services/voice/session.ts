// =============================================================
// src/services/voice/session.ts
// Voice Session Management & Database Persistence
// =============================================================

import { prisma } from '@/lib/db';
import { ApiError } from '@/lib/api-error';
import { getVoiceProfile } from './voices';
import type { VoiceSessionState } from './types';

export async function startVoiceSession(
  userId: string,
  characterSlug: string
): Promise<VoiceSessionState> {
  // Look up character
  const character = await prisma.character.findUnique({
    where: { slug: characterSlug },
  });

  if (!character) {
    throw new Error(`Character with slug "${characterSlug}" not found`);
  }
  if (character.status === 'DISABLED') {
    throw new ApiError('CHARACTER_DISABLED', 'This character is currently unavailable.', 403);
  }

  const voiceProfile = getVoiceProfile(characterSlug);

  const session = await prisma.voiceSession.create({
    data: {
      userId,
      characterId: character.id,
      provider: voiceProfile.provider,
      voiceId: voiceProfile.voiceId,
      status: 'active',
    },
  });

  return {
    id: session.id,
    userId: session.userId,
    characterSlug,
    status: 'active',
    startedAt: session.startedAt.toISOString(),
    durationSeconds: 0,
    messageCount: 0,
  };
}

export async function endVoiceSession(
  sessionId: string,
  userId: string,
  durationSeconds: number,
  messageCount: number
): Promise<void> {
  // Verify session belongs to user
  const session = await prisma.voiceSession.findFirst({
    where: {
      id: sessionId,
      userId,
    },
  });

  if (!session) {
    return;
  }

  const roundedMinutes = Math.max(1, Math.ceil(durationSeconds / 60));

  await prisma.$transaction([
    prisma.voiceSession.update({
      where: { id: sessionId },
      data: {
        status: 'completed',
        endedAt: new Date(),
        durationSeconds,
        messageCount,
      },
    }),
    prisma.usageRecord.create({
      data: {
        userId,
        type: 'voice_minute',
        quantity: roundedMinutes,
        metadata: {
          sessionId,
          characterId: session.characterId,
          durationSeconds,
          messageCount,
        },
      },
    }),
  ]);
}

export async function getVoiceSession(
  sessionId: string,
  userId: string
): Promise<VoiceSessionState | null> {
  const session = await prisma.voiceSession.findFirst({
    where: { id: sessionId, userId },
    include: { character: { select: { slug: true } } },
  });

  if (!session) return null;

  return {
    id: session.id,
    userId: session.userId,
    characterSlug: session.character.slug,
    status: session.status as 'active' | 'completed' | 'failed',
    startedAt: session.startedAt.toISOString(),
    durationSeconds: session.durationSeconds,
    messageCount: session.messageCount,
  };
}
