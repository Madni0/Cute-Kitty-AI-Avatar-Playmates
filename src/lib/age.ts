// =============================================================
// src/lib/age.ts
// Age helpers. IMPORTANT: a date of birth typed by the user is SELF-DECLARED.
// It is a gate, not verification. Real verification needs a third-party provider
// (document/face/credit-card check) which is NOT implemented here.
// =============================================================

export const MIN_AGE = 18;
export const AGE_BLOCK_COOKIE = 'ck_age_block';
export const AGE_OK_COOKIE = 'ck_age_ok';

/** 'self_declared' is the only implemented mode. 'provider' requires an integration that does not exist yet. */
export function ageVerificationMode(): 'self_declared' | 'provider' {
  return process.env.AGE_VERIFICATION_MODE === 'provider' ? 'provider' : 'self_declared';
}

/** Parse yyyy-mm-dd strictly. Returns a UTC date or null. */
export function parseBirthDate(input: unknown): Date | null {
  if (typeof input !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(input)) return null;
  const [y, m, d] = input.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null;
  return date;
}

export function computeAge(birth: Date, now: Date = new Date()): number {
  let age = now.getUTCFullYear() - birth.getUTCFullYear();
  const beforeBirthday =
    now.getUTCMonth() < birth.getUTCMonth() ||
    (now.getUTCMonth() === birth.getUTCMonth() && now.getUTCDate() < birth.getUTCDate());
  if (beforeBirthday) age -= 1;
  return age;
}

export type BirthDateCheck =
  | { ok: true; date: Date; age: number }
  | { ok: false; reason: 'invalid' | 'future' | 'implausible' | 'under_age' };

export function checkBirthDate(input: unknown, now: Date = new Date()): BirthDateCheck {
  const date = parseBirthDate(input);
  if (!date) return { ok: false, reason: 'invalid' };
  if (date.getTime() > now.getTime()) return { ok: false, reason: 'future' };
  const age = computeAge(date, now);
  if (age > 120) return { ok: false, reason: 'implausible' };
  if (age < MIN_AGE) return { ok: false, reason: 'under_age' };
  return { ok: true, date, age };
}
