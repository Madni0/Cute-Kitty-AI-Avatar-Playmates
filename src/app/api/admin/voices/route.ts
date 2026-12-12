// =============================================================
// src/app/api/admin/voices/route.ts
// Admin Voice Management — List all 12 character voice configurations
// =============================================================

import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { successResponse, handleApiError } from '@/lib/api-helpers';
import { getAllVoiceProfiles } from '@/services/voice';

export async function GET() {
  try {
    await requireAdmin();

    const dbCharacters = await prisma.character.findMany({
      select: {
        slug: true,
        displayName: true,
        referenceImage: true,
        voiceConfig: true,
      },
    });

    const defaultProfiles = getAllVoiceProfiles();

    // Merge default registry with any DB overrides
    const merged = defaultProfiles.map((def) => {
      const dbChar = dbCharacters.find((c) => c.slug === def.slug);
      const dbVoice = (dbChar?.voiceConfig as any) || {};

      return {
        ...def,
        provider: dbVoice.provider || def.provider,
        voiceId: dbVoice.voiceId || def.voiceId,
        rate: dbVoice.rate !== undefined ? Number(dbVoice.rate) : def.rate,
        pitch: dbVoice.pitch !== undefined ? Number(dbVoice.pitch) : def.pitch,
        stability: dbVoice.stability !== undefined ? Number(dbVoice.stability) : def.stability,
        similarityBoost: dbVoice.similarityBoost !== undefined ? Number(dbVoice.similarityBoost) : def.similarityBoost,
        referenceImage: dbChar?.referenceImage || `/assets/characters/${def.slug}/profile.jpg`,
      };
    });

    return successResponse(merged, 'Character voice profiles retrieved');
  } catch (err) {
    return handleApiError(err);
  }
}
