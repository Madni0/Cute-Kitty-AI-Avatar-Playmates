// =============================================================
// src/services/avatar/types.ts
// Real-time avatar engine types (Phase 07.1)
// =============================================================

export type AvatarProviderId = 'simli' | 'heygen' | 'tavus' | 'did';

export const AVATAR_PROVIDER_IDS: AvatarProviderId[] = ['simli', 'heygen', 'tavus', 'did'];

/** Registry/profile for one character's avatar. IDs are EMPTY until a real provider avatar is registered. */
export interface CharacterAvatarProfile {
  slug: string;
  characterName: string;
  provider: AvatarProviderId;
  /** Provider-specific avatar/face ID. Empty string = not registered with the provider. */
  avatarId: string;
  /** Admin switch. A character cannot start sessions unless active AND avatarId is set. */
  active: boolean;
  referenceImageUrl: string;
  previewVideoUrl?: string;
}

export type SessionEndReason =
  | 'user'
  | 'heartbeat_timeout'
  | 'allowance_exhausted'
  | 'max_duration'
  | 'replaced'
  | 'error';

export type AvatarSessionStatus = 'active' | 'completed' | 'expired' | 'failed';

/** Returned to the browser when a session starts or resumes. Contains the ONLY copy of the provider token. */
export interface AvatarSessionStartResponse {
  sessionId: string;
  provider: AvatarProviderId;
  characterSlug: string;
  characterName: string;
  /** Short-lived, session-scoped provider credential. Never the provider API key. */
  sessionToken: string;
  expiresAt: string;
  heartbeatIntervalSec: number;
  remainingSeconds: number;
  resumed: boolean;
  /** Phase 08: current interaction state (mode / mood / pace). */
  interaction?: { mode: string; mood?: string; paceLevel: number };
  /** Phase 08: modes this character supports (from its personality config). */
  supportedModes?: string[];
  /** Phase 08: what this provider + admin settings actually allow. */
  actionSupport?: {
    id: string;
    name: string;
    category: string;
    kind: string;
    status: 'available' | 'unsupported_by_provider' | 'disabled';
    reason?: string;
  }[];
}

export interface HeartbeatResponse {
  sessionId: string;
  remainingSeconds: number;
  expiresAt: string;
}

export interface AllowanceResult {
  allowed: boolean;
  /** 'admin' | planKey | 'none' */
  basis: string;
  planLabel?: string;
  allowanceSeconds: number;
  usedSeconds: number;
  remainingSeconds: number;
  /** Set when not allowed. */
  code?: 'ALLOWANCE_EXHAUSTED' | 'PLANS_NOT_APPROVED';
  reason?: string;
}

export interface AvatarTurnResult {
  userTranscript: string;
  aiResponseText: string;
  audioBase64: string;
  audioMimeType: string;
  /** Detected conversational tone (rule-based text classifier). NOT a facial-expression control. */
  tone: { label: string; intensity: string };
  metrics: {
    sttLatencyMs: number;
    aiLatencyMs: number;
    ttsLatencyMs: number;
    totalLatencyMs: number;
  };
  /** Phase 08 */
  /** True when a spoken command was recognised in this utterance. */
  commandDetected?: boolean;
  actions?: {
    logId: string;
    actionId: string;
    name: string;
    status: string;
    message: string;
    clientCommand?: { type: 'interrupt' } | { type: 'camera'; zoom: 'in' | 'out' | 'reset' };
  }[];
  interaction?: { mode: string; mood?: string; paceLevel: number };
  /** True when the whole utterance was a stop command: no reply/audio was generated. */
  responseSkipped?: boolean;
}
