// =============================================================
// src/services/avatar/actions/modes.ts
// Interaction modes (Phase 08) and per-character support.
// Personality configs are NEVER modified: support is derived from each
// character's existing `conversationModes`.
// =============================================================

import type { CharacterPersonalityConfig, ConversationMode } from '@/services/ai/personalities';
import { INTERACTION_MODES, type InteractionMode } from './registry';

export const MODE_LABELS: Record<InteractionMode, string> = {
  normal: 'Normal conversation',
  storytelling: 'Storytelling',
  roleplay: 'Roleplay',
  games: 'Interactive games',
  learning: 'Learning and questions',
  entertainment: 'Entertainment',
};

/** Maps the Phase 08 user-facing mode to the Phase 05 prompt mode. */
export const MODE_TO_CONVERSATION: Record<InteractionMode, ConversationMode> = {
  normal: 'normal',
  storytelling: 'creative_storytelling',
  roleplay: 'interactive_roleplay',
  games: 'interactive_games',
  learning: 'learning_discussion',
  entertainment: 'entertainment',
};

/**
 * Modes no approved personality config can list (they did not exist then) or that are the baseline.
 * They are available to every character.
 */
const ALWAYS_AVAILABLE = new Set<InteractionMode>(['normal', 'games', 'entertainment']);

export function characterSupportsMode(
  personality: CharacterPersonalityConfig | undefined,
  mode: InteractionMode
): boolean {
  if (personality?.conversationModesCustomized) {
    // An admin chose the full list explicitly, so it is authoritative (normal is always kept).
    return mode === 'normal' || personality.conversationModes.includes(MODE_TO_CONVERSATION[mode]);
  }
  if (ALWAYS_AVAILABLE.has(mode)) return true;
  if (!personality) return false;
  const list = personality.conversationModes ?? [];
  if (list.length === 0) return true; // nothing configured = no restriction
  return list.includes(MODE_TO_CONVERSATION[mode]);
}

export function supportedModesFor(personality: CharacterPersonalityConfig | undefined): InteractionMode[] {
  return INTERACTION_MODES.filter((m) => characterSupportsMode(personality, m));
}
