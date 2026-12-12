// =============================================================
// src/lib/access.ts
// Gate for AI experiences (text chat, voice, live avatar).
//   1. signed in
//   2. email verified   (enforced whenever email can be delivered, see isEmailVerificationEnforced)
//   3. age confirmed    (self-declared DOB >= 18; see lib/age.ts for what that does NOT prove)
// Server-side only. The UI mirrors these rules but is never relied on.
// =============================================================

import { requireAuth, type SessionUser } from './auth';
import { ApiError } from './api-error';
import { ageVerificationMode } from './age';
import { isEmailVerificationEnforced } from '@/services/email';

export function assertAiAccess(user: Pick<SessionUser, 'emailVerified' | 'ageVerifiedAt' | 'ageVerificationMethod'>): void {
  if (isEmailVerificationEnforced() && !user.emailVerified) {
    throw new ApiError('EMAIL_NOT_VERIFIED', 'Please verify your email address to use AI characters.', 403);
  }
  if (!user.ageVerifiedAt) {
    throw new ApiError('AGE_REQUIRED', 'You must confirm you are 18 or older to use AI characters.', 403);
  }
  if (ageVerificationMode() === 'provider' && !String(user.ageVerificationMethod ?? '').startsWith('provider:')) {
    // A stronger verification mode is configured but no provider integration exists yet.
    throw new ApiError('AGE_VERIFICATION_UNAVAILABLE', 'Age verification is required but no verification provider is available.', 503);
  }
}

export async function requireAiAccess(): Promise<SessionUser> {
  const user = await requireAuth();
  assertAiAccess(user);
  return user;
}
