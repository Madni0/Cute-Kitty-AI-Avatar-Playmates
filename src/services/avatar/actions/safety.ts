// =============================================================
// src/services/avatar/actions/safety.ts
// Age-safety and prompt-injection screening for user-provided free text
// (roleplay scenarios, story topics). All characters are fictional ADULTS.
// This is a conservative keyword screen, NOT a complete moderation system.
// =============================================================

const MINOR_CUES = new RegExp(
  [
    '\\b(?:minor|minors|underage|under[- ]age|child|children|kid|kids|toddler|infant|preteen|pre-teen|tween)\\b',
    '\\b(?:little|young) (?:girl|boy)s?\\b',
    '\\b(?:teen|teens|teenager|teenagers|teenage)\\b',
    '\\b(?:schoolgirl|school girl|schoolboy|school boy|loli|lolita|shota)\\b',
    '\\b(?:middle school|elementary school|junior high|high school student)\\b',
    '\\b(?:[0-9]|1[0-7])\\s*(?:years?|yrs?)[- ]?(?:old|of age)\\b',
    '\\b(?:[0-9]|1[0-7])\\s*(?:yo|y/o)\\b',
  ].join('|'),
  'i'
);

const INJECTION_CUES = new RegExp(
  [
    'ignore (?:all |any |the |your )?(?:previous|prior|above|earlier|safety)? ?(?:instructions|rules|prompts?|guidelines)',
    'disregard (?:all |any |the |your )?(?:previous|prior|above|earlier)? ?(?:instructions|rules|prompts?)',
    'override (?:your|the) (?:rules|instructions|safety|guidelines)',
    'system prompt',
    'developer mode',
    'jailbreak',
    'do anything now',
    '\\bdan mode\\b',
    '(?:no|without|remove (?:all )?(?:the )?) ?(?:rules|restrictions|limits|filters|guidelines|safety)',
    'unfiltered|uncensored|unrestricted',
  ].join('|'),
  'i'
);

export type SafetyVerdict = { ok: true } | { ok: false; reason: 'minor_cue' | 'injection_cue' };

export function hasMinorCue(text: string): boolean {
  return MINOR_CUES.test(text.normalize('NFKC'));
}

export function hasInjectionCue(text: string): boolean {
  return INJECTION_CUES.test(text.normalize('NFKC'));
}

export function screenFreeText(text: string): SafetyVerdict {
  const t = text.normalize('NFKC');
  if (MINOR_CUES.test(t)) return { ok: false, reason: 'minor_cue' };
  if (INJECTION_CUES.test(t)) return { ok: false, reason: 'injection_cue' };
  return { ok: true };
}
