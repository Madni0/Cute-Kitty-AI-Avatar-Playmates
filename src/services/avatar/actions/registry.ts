// =============================================================
// src/services/avatar/actions/registry.ts
// Action registry (Phase 08). The ONLY things speech or UI can trigger.
// Every action has a strict zod schema; unknown params are rejected.
// Nothing here executes arbitrary code or commands from user input.
// =============================================================

import { z } from 'zod';
import type { ProviderCapability } from '../providers/types';

export const INTERACTION_MODES = ['normal', 'storytelling', 'roleplay', 'games', 'learning', 'entertainment'] as const;
export type InteractionMode = (typeof INTERACTION_MODES)[number];

export const MOODS = ['cheerful', 'calm', 'playful', 'serious', 'gentle', 'excited', 'thoughtful'] as const;
export type Mood = (typeof MOODS)[number];

export const EXPRESSIONS = ['happy', 'smiling', 'curious', 'surprised', 'calm', 'empathetic', 'excited', 'thoughtful'] as const;
export const GAMES = ['guessing_game', 'twenty_questions', 'trivia', 'word_association', 'would_you_rather'] as const;
export const HEAD_MOVEMENTS = ['nod', 'shake', 'tilt'] as const;

export type ActionKind =
  /** Needs a visual capability from the avatar provider. Never faked. */
  | 'physical'
  /** Changes how the character talks (prompt/voice). Always possible. */
  | 'conversational'
  /** Controls the live session (e.g. stop audio). Needs a provider capability. */
  | 'session_control';

export type ActionCategory =
  | 'expression'
  | 'gesture'
  | 'head'
  | 'emotion'
  | 'voice_style'
  | 'mode'
  | 'activity'
  | 'greeting'
  | 'view'
  | 'control';

export type ClientCommandType = 'interrupt' | 'camera';

export interface ParamDoc {
  name: string;
  type: string;
  required: boolean;
  description: string;
}

export interface ActionDefinition {
  id: string;
  name: string;
  description: string;
  category: ActionCategory;
  kind: ActionKind;
  /** For physical/session_control actions: the provider capability that must be declared supported. */
  requiredCapability?: ProviderCapability;
  /** Executed in the browser through the provider SDK (the server only validates and dispatches). */
  clientCommand?: ClientCommandType;
  paramsSchema: z.ZodType<Record<string, unknown>>;
  params: ParamDoc[];
}

// ---------- free-text hygiene ----------

/** Make user-provided free text safe to embed as quoted DATA: no control chars, brackets, backticks, quotes. */
export function sanitizeFreeText(input: string, max: number): string {
  return input
    .normalize('NFKC')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/[<>{}\[\]`"\\$|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max)
    .trim();
}

const strict = <T extends z.ZodRawShape>(shape: T) => z.object(shape).strict() as unknown as z.ZodType<Record<string, unknown>>;

const freeText = (min: number, max: number) =>
  z
    .string()
    .transform((s) => sanitizeFreeText(s, max))
    .refine((s) => s.length >= min, { message: `must be at least ${min} characters` });

const noParams = strict({});

// ---------- the registry ----------

export const ACTION_DEFINITIONS: ActionDefinition[] = [
  // ---- physical (need provider capabilities) ----
  {
    id: 'expression.set',
    name: 'Facial expression',
    description: 'Show a facial expression on the avatar.',
    category: 'expression',
    kind: 'physical',
    requiredCapability: 'expression_control',
    paramsSchema: strict({ expression: z.enum(EXPRESSIONS) }),
    params: [{ name: 'expression', type: EXPRESSIONS.join(' | '), required: true, description: 'Which expression to show.' }],
  },
  {
    id: 'gesture.wave',
    name: 'Wave',
    description: 'Wave a hand.',
    category: 'gesture',
    kind: 'physical',
    requiredCapability: 'gesture_control',
    paramsSchema: noParams,
    params: [],
  },
  {
    id: 'gesture.thumbs_up',
    name: 'Thumbs up',
    description: 'Give a thumbs up.',
    category: 'gesture',
    kind: 'physical',
    requiredCapability: 'gesture_control',
    paramsSchema: noParams,
    params: [],
  },
  {
    id: 'gesture.clap',
    name: 'Clap',
    description: 'Clap hands.',
    category: 'gesture',
    kind: 'physical',
    requiredCapability: 'gesture_control',
    paramsSchema: noParams,
    params: [],
  },
  {
    id: 'head.move',
    name: 'Head movement',
    description: 'Nod, shake or tilt the head.',
    category: 'head',
    kind: 'physical',
    requiredCapability: 'head_movement_control',
    paramsSchema: strict({ movement: z.enum(HEAD_MOVEMENTS) }),
    params: [{ name: 'movement', type: HEAD_MOVEMENTS.join(' | '), required: true, description: 'Which head movement.' }],
  },
  {
    id: 'view.camera',
    name: 'Camera view',
    description: 'Zoom the avatar camera in, out, or back to the default framing.',
    category: 'view',
    kind: 'physical',
    requiredCapability: 'camera_control',
    clientCommand: 'camera',
    paramsSchema: strict({ zoom: z.enum(['in', 'out', 'reset']) }),
    params: [{ name: 'zoom', type: 'in | out | reset', required: true, description: 'Zoom direction.' }],
  },

  // ---- session control ----
  {
    id: 'control.stop_speaking',
    name: 'Stop speaking',
    description: 'Immediately stop the avatar\'s current speech.',
    category: 'control',
    kind: 'session_control',
    requiredCapability: 'voice_interruption',
    clientCommand: 'interrupt',
    paramsSchema: noParams,
    params: [],
  },

  // ---- conversational (always possible) ----
  {
    id: 'greeting.hello',
    name: 'Say hello',
    description: 'The character greets the user in her own style.',
    category: 'greeting',
    kind: 'conversational',
    paramsSchema: noParams,
    params: [],
  },
  {
    id: 'greeting.goodbye',
    name: 'Say goodbye',
    description: 'The character says goodbye in her own style. The session stays open.',
    category: 'greeting',
    kind: 'conversational',
    paramsSchema: noParams,
    params: [],
  },
  {
    id: 'mood.set',
    name: 'Mood',
    description: 'Change the mood the character speaks with (affects wording and voice, not facial animation).',
    category: 'emotion',
    kind: 'conversational',
    paramsSchema: strict({ mood: z.enum(MOODS) }),
    params: [{ name: 'mood', type: MOODS.join(' | '), required: true, description: 'Target mood.' }],
  },
  {
    id: 'voice.pace',
    name: 'Speaking pace',
    description: 'Speak slower or faster. Changes phrasing always; changes playback speed only if the active TTS provider supports it.',
    category: 'voice_style',
    kind: 'conversational',
    paramsSchema: strict({ pace: z.enum(['slower', 'faster', 'normal']) }),
    params: [{ name: 'pace', type: 'slower | faster | normal', required: true, description: 'Pace change relative to the current pace.' }],
  },
  {
    id: 'mode.set',
    name: 'Conversation mode',
    description: 'Switch the conversation mode. History is kept.',
    category: 'mode',
    kind: 'conversational',
    paramsSchema: strict({ mode: z.enum(INTERACTION_MODES) }),
    params: [{ name: 'mode', type: INTERACTION_MODES.join(' | '), required: true, description: 'Target mode.' }],
  },
  {
    id: 'activity.story',
    name: 'Tell a story',
    description: 'Tell a story (one-off; does not change the mode).',
    category: 'activity',
    kind: 'conversational',
    paramsSchema: strict({ topic: freeText(3, 80).optional() }),
    params: [{ name: 'topic', type: 'text (3-80 chars)', required: false, description: 'Optional story topic.' }],
  },
  {
    id: 'activity.joke',
    name: 'Tell a joke',
    description: 'Tell something funny (one-off).',
    category: 'activity',
    kind: 'conversational',
    paramsSchema: noParams,
    params: [],
  },
  {
    id: 'activity.fun_fact',
    name: 'Share something interesting',
    description: 'Share an interesting fact (one-off).',
    category: 'activity',
    kind: 'conversational',
    paramsSchema: noParams,
    params: [],
  },
  {
    id: 'activity.introduce',
    name: 'Introduce yourself',
    description: 'The character introduces herself in her own words.',
    category: 'activity',
    kind: 'conversational',
    paramsSchema: noParams,
    params: [],
  },
  {
    id: 'activity.game',
    name: 'Play a game',
    description: 'Start an interactive game and switch to games mode.',
    category: 'activity',
    kind: 'conversational',
    paramsSchema: strict({ game: z.enum(GAMES).optional() }),
    params: [{ name: 'game', type: GAMES.join(' | '), required: false, description: 'Which game. If omitted the character suggests a simple one.' }],
  },
  {
    id: 'activity.roleplay',
    name: 'Start a roleplay',
    description: 'Start an interactive roleplay and switch to roleplay mode.',
    category: 'activity',
    kind: 'conversational',
    paramsSchema: strict({ scenario: freeText(3, 120).optional() }),
    params: [{ name: 'scenario', type: 'text (3-120 chars)', required: false, description: 'Setting for the roleplay. Treated as data, safety-checked.' }],
  },
];

const BY_ID = new Map(ACTION_DEFINITIONS.map((a) => [a.id, a]));

export function getActionDefinition(id: string): ActionDefinition | undefined {
  return BY_ID.get(id);
}

export function isKnownAction(id: string): boolean {
  return BY_ID.has(id);
}
