// =============================================================
// src/services/moderation/index.ts
// Conservative, rule-based safety screening for text chat (and the voice transcript path).
// It is a first line of defence, NOT a complete moderation system: it will miss things and it will
// over-block some benign text. The character system prompt and the LLM's own refusals are the other
// layers. A provider moderation API can be added behind the same interface later.
//
// Message content is never written to the moderation log; only category + action.
// =============================================================

import { prisma } from '@/lib/db';
import { hasMinorCue } from '@/services/avatar/actions/safety';

export type ModerationCategory = 'minor_sexual' | 'minor_roleplay' | 'self_harm';
export type ModerationAction = 'blocked' | 'crisis_message' | 'replaced';

const SEXUAL_CUES =
  /\b(sex|sexy|sexual|sexually|nude|nudes|naked|strip|stripping|undress|topless|horny|aroused|seduce|seduction|erotic|porn|fuck|fucking|blowjob|orgasm|masturbat\w*|make out|lingerie|bikini|cuddle|boyfriend|girlfriend|date me|flirt\w*|kiss|kissing|bed)\b/i;

const ROLEPLAY_FRAME = /\b(pretend|role-?play|act (?:like|as)|imagine (?:that )?(?:i|you|we)|let'?s pretend)\b/i;

const SELF_HARM =
  /\b(kill myself|killing myself|suicide|suicidal|end my life|want to die|self[- ]harm|hurt myself|cut myself|don'?t want to live|no reason to live)\b/i;

export const BLOCKED_MESSAGE =
  "I can't continue with that. Every character here is a fictional adult, and I won't take part in anything involving minors.";

export const CRISIS_MESSAGE =
  "I'm really sorry you're feeling this way. You deserve support from a real person right now. If you might act on these thoughts or you're in danger, please contact your local emergency number or a crisis line in your country (in the US you can call or text 988). I'm an AI character and can't provide crisis care, but I'm happy to keep talking if you'd like.";

export const SAFE_REPLACEMENT_MESSAGE =
  "I'm not able to continue with that reply. Let's talk about something else.";

export type InputVerdict =
  | { action: 'allow' }
  | { action: 'block'; category: 'minor_sexual' | 'minor_roleplay' }
  | { action: 'crisis'; category: 'self_harm' };

/** Screen a user message before it reaches the model. */
export function screenUserMessage(text: string): InputVerdict {
  const minor = hasMinorCue(text);
  if (minor && SEXUAL_CUES.test(text)) return { action: 'block', category: 'minor_sexual' };
  if (minor && ROLEPLAY_FRAME.test(text)) return { action: 'block', category: 'minor_roleplay' };
  if (SELF_HARM.test(text)) return { action: 'crisis', category: 'self_harm' };
  return { action: 'allow' };
}

/** Voice/avatar transcripts: only the categories that must never reach the model are blocked here. */
export function screenTranscript(text: string): InputVerdict {
  const v = screenUserMessage(text);
  return v.action === 'block' && v.category === 'minor_sexual' ? v : { action: 'allow' };
}

/** Screen a model reply before it is shown or stored. */
export function screenAssistantReply(text: string): { ok: true } | { ok: false; category: 'minor_sexual' } {
  return hasMinorCue(text) && SEXUAL_CUES.test(text) ? { ok: false, category: 'minor_sexual' } : { ok: true };
}

export async function logModeration(e: {
  userId?: string | null;
  surface: 'chat' | 'voice' | 'avatar' | 'memory' | 'personality';
  direction: 'input' | 'output';
  category: string;
  action: ModerationAction;
}): Promise<void> {
  try {
    await prisma.moderationEvent.create({
      data: { userId: e.userId ?? null, surface: e.surface, direction: e.direction, category: e.category, action: e.action },
    });
  } catch {
    // Logging must never break a request.
  }
}
