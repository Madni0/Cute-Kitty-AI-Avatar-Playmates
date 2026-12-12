// =============================================================
// src/services/avatar/avatars.ts
// Avatar registry for the 12 official characters.
// Derived from src/config/characters.ts (single source of truth for
// slug / name / image). Provider avatar IDs are intentionally EMPTY:
// they must be registered by an admin after real provider onboarding.
// =============================================================

import { prisma } from '@/lib/db';
import { OFFICIAL_CHARACTERS } from '@/config/characters';
import type { AvatarProviderId, CharacterAvatarProfile } from './types';
import { AVATAR_PROVIDER_IDS } from './types';

/** Provisional default provider (see docs/PHASE_07_PROVIDER_EVALUATION.md). Admin can change per character. */
export const DEFAULT_AVATAR_PROVIDER: AvatarProviderId = 'simli';

export const OFFICIAL_AVATAR_PROFILES: CharacterAvatarProfile[] = OFFICIAL_CHARACTERS.map((c) => ({
  slug: c.slug,
  characterName: c.displayName,
  provider: DEFAULT_AVATAR_PROVIDER,
  avatarId: '',
  active: false,
  referenceImageUrl: c.referenceImage,
  previewVideoUrl: c.previewVideo,
}));

export function getDefaultAvatarProfile(slug: string): CharacterAvatarProfile | undefined {
  return OFFICIAL_AVATAR_PROFILES.find((p) => p.slug === slug);
}

interface StoredAvatarConfig {
  provider?: string;
  avatarId?: string;
  active?: boolean;
}

/** Merge a default profile with the admin override stored in Character.aiConfig.avatarConfig. */
export function mergeAvatarConfig(
  base: CharacterAvatarProfile,
  stored: StoredAvatarConfig | undefined | null
): CharacterAvatarProfile {
  if (!stored) return base;
  const provider = (AVATAR_PROVIDER_IDS as string[]).includes(stored.provider ?? '')
    ? (stored.provider as AvatarProviderId)
    : base.provider;
  return {
    ...base,
    provider,
    avatarId: typeof stored.avatarId === 'string' ? stored.avatarId.trim() : base.avatarId,
    active: typeof stored.active === 'boolean' ? stored.active : base.active,
  };
}

/** Effective profile for a character (registry + DB override). Returns null for unknown slugs. */
export async function resolveAvatarProfile(slug: string): Promise<CharacterAvatarProfile | null> {
  const base = getDefaultAvatarProfile(slug);
  if (!base) return null;
  const row = await prisma.character.findUnique({ where: { slug }, select: { aiConfig: true } });
  const stored = ((row?.aiConfig as Record<string, unknown> | null)?.avatarConfig ?? null) as StoredAvatarConfig | null;
  return mergeAvatarConfig(base, stored);
}

export async function resolveAllAvatarProfiles(): Promise<CharacterAvatarProfile[]> {
  const rows = await prisma.character.findMany({ select: { slug: true, aiConfig: true, previewVideo: true } });
  return OFFICIAL_AVATAR_PROFILES.map((base) => {
    const row = rows.find((r) => r.slug === base.slug);
    const stored = ((row?.aiConfig as Record<string, unknown> | null)?.avatarConfig ?? null) as StoredAvatarConfig | null;
    const merged = mergeAvatarConfig(base, stored);
    return { ...merged, previewVideoUrl: row?.previewVideo ?? merged.previewVideoUrl };
  });
}

export function getAllAvatarProfiles(): CharacterAvatarProfile[] {
  return OFFICIAL_AVATAR_PROFILES;
}
