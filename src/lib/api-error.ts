// =============================================================
// src/lib/api-error.ts
// Typed API error carrying a stable machine-readable code.
// =============================================================

export type ApiErrorCode =
  | 'VALIDATION_ERROR'
  | 'RATE_LIMITED'
  | 'PROVIDER_NOT_CONFIGURED'
  | 'PROVIDER_NOT_IMPLEMENTED'
  | 'AVATAR_NOT_CONFIGURED'
  | 'AVATAR_INACTIVE'
  | 'PROVIDER_ERROR'
  | 'SESSION_ALREADY_ACTIVE'
  | 'SESSION_NOT_FOUND'
  | 'SESSION_EXPIRED'
  | 'ALLOWANCE_EXHAUSTED'
  | 'PLANS_NOT_APPROVED'
  | 'STT_NOT_CONFIGURED'
  | 'TTS_NOT_CONFIGURED'
  | 'AI_NOT_CONFIGURED'
  | 'CHARACTER_NOT_FOUND'
  | 'AGE_REQUIRED'
  | 'AGE_RESTRICTED'
  | 'AGE_VERIFICATION_UNAVAILABLE'
  | 'EMAIL_NOT_VERIFIED'
  | 'EMAIL_NOT_CONFIGURED'
  | 'CONTENT_BLOCKED'
  | 'CHARACTER_DISABLED'
  | 'CONVERSATION_NOT_FOUND'
  | 'AI_PROVIDER_ERROR'
  | 'MEMORY_REJECTED'
  | 'MEMORY_DISABLED'
  | 'INVALID_TOKEN'
  | 'ALREADY_FAVORITE'
  | 'NOT_FAVORITE'
  | 'INVALID_FILE'
  | 'PASSWORD_INCORRECT'
  | 'CONFIRMATION_REQUIRED';

export class ApiError extends Error {
  constructor(
    public readonly code: ApiErrorCode,
    message: string,
    public readonly status: number = 400,
    public readonly extra?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'ApiError';
  }
}
