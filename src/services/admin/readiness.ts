// =============================================================
// src/services/admin/readiness.ts
// Per-character readiness summary for the admin personality editor (portrait, voice, avatar, modes).
// Reports configuration state only; it does not call any external provider.
// =============================================================

import { cfEnv } from '@/lib/cf-env';
import { OFFICIAL_CHARACTERS } from '@/config/characters';
import { resolveAllAvatarProfiles } from '@/services/avatar';
import { getProviderStatuses } from '@/services/avatar/providers';
import { getVoiceProfile, isSTTConfigured, isTTSConfigured } from '@/services/voice';
import { supportedModesFor } from '@/services/avatar/actions/modes';
import { resolvePersonality } from '@/services/ai/personality-store';
import { isAIConfigured } from '@/services/ai';

export interface CharacterReadiness {
  portrait: boolean;
  textChat: { aiConfigured: boolean };
  voice: { voiceVerified: boolean; ttsConfigured: boolean; sttConfigured: boolean };
  avatar: { provider: string; providerImplemented: boolean; providerConfigured: boolean; avatarIdSet: boolean; active: boolean };
  supportedModes: string[];
}

/** Checks the Worker's static assets (public/) for the character portrait. */
async function portraitExists(slug: string): Promise<boolean> {
  const assets = cfEnv().ASSETS;
  if (!assets) return false;
  try {
    const res = await assets.fetch(new Request(`https://assets.local/assets/characters/${slug}/profile.jpg`, { method: 'HEAD' }));
    return res.ok;
  } catch {
    return false;
  }
}

export async function getAdminReadiness(): Promise<Record<string, CharacterReadiness>> {
  const [profiles] = await Promise.all([resolveAllAvatarProfiles()]);
  const providers = getProviderStatuses();
  const out: Record<string, CharacterReadiness> = {};
  for (const c of OFFICIAL_CHARACTERS) {
    const voice = getVoiceProfile(c.slug);
    const avatar = profiles.find((p) => p.slug === c.slug);
    const prov = providers.find((x) => x.id === avatar?.provider);
    out[c.slug] = {
      portrait: await portraitExists(c.slug),
      textChat: { aiConfigured: isAIConfigured() },
      voice: { voiceVerified: Boolean(voice.voiceId), ttsConfigured: isTTSConfigured(voice), sttConfigured: isSTTConfigured() },
      avatar: {
        provider: avatar?.provider ?? 'none',
        providerImplemented: prov?.implemented ?? false,
        providerConfigured: prov?.configured ?? false,
        avatarIdSet: Boolean(avatar?.avatarId),
        active: Boolean(avatar?.active),
      },
      supportedModes: supportedModesFor(await resolvePersonality(c.slug)),
    };
  }
  return out;
}
