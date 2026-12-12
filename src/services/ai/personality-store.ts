// =============================================================
// src/services/ai/personality-store.ts
// Admin-editable personality layer (Phase 08.1).
//
// The built-in configs in personalities.ts remain the defaults and are never modified.
// An admin edit is stored as a PARTIAL override (CharacterPersonality.overrides JSON) and merged
// over the default at read time. Resetting deletes the override. Enabling/disabling a character is
// Character.status (AVAILABLE | DISABLED).
// =============================================================

import { z } from 'zod';
import { prisma } from '@/lib/db';
import { ApiError } from '@/lib/api-error';
import {
  ALL_CONVERSATION_MODES,
  PERSONALITY_CONFIGS,
  getPersonalityBySlug,
  type CharacterPersonalityConfig,
  type ConversationMode,
} from './personalities';
import { generateSystemPrompt } from './prompt-generator';
import { screenFreeText } from '@/services/avatar/actions/safety';
import { logModeration } from '@/services/moderation';

const text = (max: number) => z.string().trim().min(1).max(max);

export const personalityOverrideSchema = z
  .object({
    description: text(1500),
    background: text(2000),
    traits: z.array(text(40)).min(1).max(12),
    communicationStyle: text(1000),
    toneOfVoice: text(500),
    interests: z.array(text(60)).min(1).max(15),
    humorStyle: text(500),
    emotionalStyle: text(800),
    roleplayPreferences: text(1500),
    conversationModes: z.array(z.enum(ALL_CONVERSATION_MODES as [ConversationMode, ...ConversationMode[]])).min(1).max(8),
    systemInstructions: text(4000),
    greeting: text(500),
  })
  .partial()
  .strict();

export type PersonalityOverride = z.infer<typeof personalityOverrideSchema>;

const EDITABLE_KEYS = Object.keys(personalityOverrideSchema.shape) as (keyof PersonalityOverride)[];

function parseStored(raw: unknown): PersonalityOverride {
  const r = personalityOverrideSchema.safeParse(raw ?? {});
  return r.success ? r.data : {};
}

function merge(base: CharacterPersonalityConfig, o: PersonalityOverride): CharacterPersonalityConfig {
  const merged: CharacterPersonalityConfig = { ...base };
  for (const k of EDITABLE_KEYS) {
    const v = o[k];
    if (v === undefined) continue;
    (merged as unknown as Record<string, unknown>)[k] = v;
  }
  if (o.conversationModes) merged.conversationModesCustomized = true;
  return merged;
}

/** Default + admin override. Undefined when the slug has no built-in personality. */
export async function resolvePersonality(slug: string): Promise<CharacterPersonalityConfig | undefined> {
  const base = getPersonalityBySlug(slug);
  if (!base) return undefined;
  const row = await prisma.characterPersonality.findFirst({
    where: { character: { slug } },
    select: { overrides: true },
  });
  if (!row?.overrides) return base;
  return merge(base, parseStored(row.overrides));
}

/** Throws unless the character exists and is not disabled. Returns the DB character. */
export async function requireEnabledCharacter(slug: string) {
  const character = await prisma.character.findUnique({ where: { slug } });
  if (!character) throw new ApiError('CHARACTER_NOT_FOUND', 'Character not found.', 404);
  if (character.status === 'DISABLED') {
    throw new ApiError('CHARACTER_DISABLED', 'This character is currently unavailable.', 403);
  }
  return character;
}

/** Screens every free-text value of an override. Throws ApiError(VALIDATION_ERROR) on a hit. */
export async function validateOverride(input: unknown, userId?: string): Promise<PersonalityOverride> {
  const parsed = personalityOverrideSchema.parse(input);
  const strings: [string, string][] = [];
  for (const [k, v] of Object.entries(parsed)) {
    if (typeof v === 'string') strings.push([k, v]);
    else if (Array.isArray(v) && k !== 'conversationModes') for (const s of v) strings.push([k, s]);
  }
  for (const [k, s] of strings) {
    const verdict = screenFreeText(s);
    if (!verdict.ok) {
      await logModeration({ userId, surface: 'personality', direction: 'input', category: 'policy', action: 'blocked' });
      throw new ApiError(
        'VALIDATION_ERROR',
        verdict.reason === 'minor_cue'
          ? `"${k}" references a minor. All characters must be fictional adults.`
          : `"${k}" contains instruction-override wording that is not allowed.`,
        422,
        { field: k }
      );
    }
  }
  return parsed;
}

export interface AdminPersonalityView {
  slug: string;
  characterId: string;
  displayName: string;
  status: string;
  isProvisional: boolean;
  customized: boolean;
  customizedFields: string[];
  updatedAt: string | null;
  updatedBy: string | null;
  effective: CharacterPersonalityConfig;
  defaults: CharacterPersonalityConfig;
}

async function viewFor(slug: string): Promise<AdminPersonalityView | null> {
  const base = getPersonalityBySlug(slug);
  const character = await prisma.character.findUnique({
    where: { slug },
    include: { personality: { select: { overrides: true, updatedAt: true, updatedBy: true } } },
  });
  if (!base || !character) return null;
  const o = parseStored(character.personality?.overrides);
  return {
    slug,
    characterId: character.id,
    displayName: character.displayName,
    status: character.status,
    isProvisional: base.isProvisional,
    customized: Object.keys(o).length > 0,
    customizedFields: Object.keys(o),
    updatedAt: character.personality && Object.keys(o).length ? character.personality.updatedAt.toISOString() : null,
    updatedBy: character.personality?.updatedBy ?? null,
    effective: merge(base, o),
    defaults: base,
  };
}

export async function listAdminPersonalities(): Promise<AdminPersonalityView[]> {
  const out: AdminPersonalityView[] = [];
  for (const cfg of PERSONALITY_CONFIGS) {
    const v = await viewFor(cfg.slug);
    if (v) out.push(v);
  }
  return out;
}

export async function getAdminPersonality(slug: string): Promise<AdminPersonalityView> {
  const v = await viewFor(slug);
  if (!v) throw new ApiError('CHARACTER_NOT_FOUND', 'Character not found.', 404);
  return v;
}

/** Merges `patch` into the stored override. A null value removes that field (back to default). */
export async function savePersonalityOverride(
  slug: string,
  patch: Record<string, unknown>,
  adminId: string
): Promise<AdminPersonalityView> {
  const current = await getAdminPersonality(slug);
  const stored = parseStored(
    (await prisma.characterPersonality.findUnique({ where: { characterId: current.characterId } }))?.overrides
  );
  const toSet: Record<string, unknown> = {};
  const toRemove: string[] = [];
  for (const [k, v] of Object.entries(patch)) {
    if (v === null) toRemove.push(k);
    else toSet[k] = v;
  }
  for (const k of toRemove) {
    if (!(EDITABLE_KEYS as string[]).includes(k)) {
      throw new ApiError('VALIDATION_ERROR', `Unknown field "${k}".`, 422);
    }
  }
  const validated = await validateOverride(toSet, adminId);
  const next: Record<string, unknown> = { ...stored, ...validated };
  for (const k of toRemove) delete next[k];
  const json = Object.keys(next).length ? (next as never) : null;

  await prisma.characterPersonality.upsert({
    where: { characterId: current.characterId },
    create: { characterId: current.characterId, overrides: json ?? undefined, updatedBy: adminId },
    update: { overrides: json ?? (null as never), updatedBy: adminId },
  });
  return getAdminPersonality(slug);
}

export async function resetPersonalityOverride(slug: string, adminId: string): Promise<AdminPersonalityView> {
  const current = await getAdminPersonality(slug);
  await prisma.characterPersonality.updateMany({
    where: { characterId: current.characterId },
    data: { overrides: null as never, updatedBy: adminId },
  });
  return getAdminPersonality(slug);
}

export async function setCharacterEnabled(slug: string, enabled: boolean): Promise<void> {
  const res = await prisma.character.updateMany({
    where: { slug },
    data: { status: enabled ? 'AVAILABLE' : 'DISABLED' },
  });
  if (res.count === 0) throw new ApiError('CHARACTER_NOT_FOUND', 'Character not found.', 404);
}

/** Prompt preview built from the effective config. Contains no user data. */
export async function previewPrompt(slug: string, mode: (typeof ALL_CONVERSATION_MODES)[number] = 'normal') {
  const effective = await resolvePersonality(slug);
  if (!effective) throw new ApiError('CHARACTER_NOT_FOUND', 'Character not found.', 404);
  return {
    systemPrompt: generateSystemPrompt({ character: effective, conversationMode: mode, messageCount: 0, memoryEnabled: false }),
    greeting: effective.greeting,
  };
}
