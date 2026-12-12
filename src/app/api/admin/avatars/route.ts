// GET /api/admin/avatars — everything the admin avatar page needs. Contains NO secrets.

import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { successResponse, handleApiError } from '@/lib/api-helpers';
import { resolveAllAvatarProfiles, getUsageSummary, listPlans } from '@/services/avatar';
import { getProviderStatuses } from '@/services/avatar/providers';
import { getPersonalityBySlug } from '@/services/ai/personalities';
import { getVoiceProfile } from '@/services/voice/voices';
import { OFFICIAL_CHARACTERS } from '@/config/characters';

export async function GET() {
  try {
    await requireAdmin();

    const [profiles, usage, plans, events, dbChars] = await Promise.all([
      resolveAllAvatarProfiles(),
      getUsageSummary(),
      listPlans(),
      prisma.avatarProviderEvent.findMany({ orderBy: { createdAt: 'desc' }, take: 50 }),
      prisma.character.findMany({ select: { id: true, slug: true } }),
    ]);
    const providers = getProviderStatuses();

    const characters = profiles.map((p) => {
      const provider = providers.find((x) => x.id === p.provider);
      const voice = getVoiceProfile(p.slug);
      const dbId = dbChars.find((c) => c.slug === p.slug)?.id;
      const last = dbId ? events.find((e) => e.kind === 'connection_test' && e.characterId === dbId) : undefined;
      const lastTest = last
        ? { ok: last.ok, code: last.code, message: last.message, at: last.createdAt.toISOString() }
        : null;
      return {
        ...p,
        displayName: OFFICIAL_CHARACTERS.find((c) => c.slug === p.slug)?.displayName ?? p.characterName,
        personalityConfigured: Boolean(getPersonalityBySlug(p.slug)),
        voice: { verified: Boolean(voice.voiceId), provider: voice.provider, status: voice.status },
        providerImplemented: provider?.implemented ?? false,
        providerConfigured: provider?.configured ?? false,
        ready: Boolean(p.active && p.avatarId && provider?.implemented && provider?.configured),
        lastTest,
      };
    });

    return successResponse({
      providers,
      characters,
      usage,
      plans,
      events,
      costRateConfigured: Number(process.env.AVATAR_COST_PER_MINUTE_USD) > 0,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
