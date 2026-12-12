// =============================================================
// src/services/avatar/providers/types.ts
// Provider-independent avatar adapter interface.
// Secrets live in server environment variables only.
// =============================================================

import type { AvatarProviderId } from '../types';

export type ProviderErrorCode =
  | 'PROVIDER_NOT_CONFIGURED'
  | 'PROVIDER_NOT_IMPLEMENTED'
  | 'AVATAR_NOT_CONFIGURED'
  | 'PROVIDER_ERROR';

export class AvatarProviderError extends Error {
  constructor(
    public readonly code: ProviderErrorCode,
    message: string,
    public readonly provider: AvatarProviderId,
    public readonly httpStatus: number = 502
  ) {
    super(message);
    this.name = 'AvatarProviderError';
  }
}

export interface CreateProviderSessionInput {
  avatarId: string;
  /** Hard cap. The provider credential must not outlive this. */
  maxSessionSeconds: number;
  /** Provider-side idle cutoff. */
  maxIdleSeconds: number;
}

export interface ProviderSessionCredentials {
  provider: AvatarProviderId;
  /** Short-lived, session-scoped token for the browser connector. NEVER the API key. */
  sessionToken: string;
  warnings: string[];
}

export interface ConnectionTestResult {
  ok: boolean;
  code?: ProviderErrorCode;
  message: string;
}

// ---------------------------------------------------------------
// Capabilities. A provider may only claim what its documentation / SDK shows.
// ---------------------------------------------------------------

export type ProviderCapability =
  | 'expression_control'
  | 'gesture_control'
  | 'head_movement_control'
  | 'camera_control'
  | 'voice_interruption'
  | 'provider_conversation_control';

export const ALL_PROVIDER_CAPABILITIES: ProviderCapability[] = [
  'expression_control',
  'gesture_control',
  'head_movement_control',
  'camera_control',
  'voice_interruption',
  'provider_conversation_control',
];

/**
 * sdk_typings        - present in the installed SDK's type definitions (not exercised against a live service)
 * not_documented     - the SDK/docs we inspected expose no such control
 * unverified_provider- provider not implemented here; nothing has been verified
 */
export type CapabilityEvidence = 'sdk_typings' | 'not_documented' | 'unverified_provider';

export interface CapabilityDeclaration {
  supported: boolean;
  evidence: CapabilityEvidence;
  note: string;
}

export type ProviderCapabilityMap = Record<ProviderCapability, CapabilityDeclaration>;

export interface AvatarProviderAdapter {
  readonly id: AvatarProviderId;
  readonly label: string;
  /** False = no verified integration exists. Calls return PROVIDER_NOT_IMPLEMENTED. */
  readonly implemented: boolean;
  /** What this provider can actually do. Anything not shown here is treated as unsupported. */
  readonly capabilities: ProviderCapabilityMap;
  /** Names of the env vars that must be set (names only; never values). */
  readonly requiredEnv: string[];
  /** Whether this provider's server API can force-terminate a session. */
  readonly supportsServerTermination: boolean;
  /** Whether this provider exposes server-side session status queries. */
  readonly supportsStatusQuery: boolean;
  isConfigured(): boolean;
  createSession(input: CreateProviderSessionInput): Promise<ProviderSessionCredentials>;
  /** Must tell the truth: a token mint is NOT proof that video streaming works. */
  testConnection(avatarId: string | undefined): Promise<ConnectionTestResult>;
}
