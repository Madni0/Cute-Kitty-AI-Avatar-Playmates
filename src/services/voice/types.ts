// =============================================================
// src/services/voice/types.ts
// Real-Time Voice Engine Types — Cute Kitty
// =============================================================

export type VoiceProvider = 'openai' | 'elevenlabs' | 'deepgram' | 'cartesia' | 'dev';

export type VoiceStatus = 'active' | 'provisional' | 'disabled';

export interface CharacterVoiceProfile {
  slug: string;
  characterName: string;
  provider: VoiceProvider;
  /** Primary provider voice identifier */
  voiceId: string;
  voiceName: string;
  /** Human-readable description of vocal tone and cadence */
  description: string;
  /** BCP 47 language tag */
  language: string;
  /** Optional regional accent note (e.g. "Irish English", "West Coast American") */
  accent?: string;
  /** Speaking speed multiplier (default 1.0, range 0.5 - 2.0) */
  rate: number;
  /** Pitch adjustment (-1.0 to 1.0) where supported */
  pitch?: number;
  /** Stability setting (0.0 to 1.0) for ElevenLabs/Cartesia */
  stability: number;
  /** Similarity boost (0.0 to 1.0) for ElevenLabs */
  similarityBoost: number;
  /** Style exaggeration (0.0 to 1.0) for ElevenLabs v2 */
  style?: number;
  /** Fallback voice configuration (e.g., standard OpenAI voice if ElevenLabs fails) */
  fallbackVoiceId: string;
  status: VoiceStatus;
}

export interface STTRequest {
  audioBuffer: Buffer;
  mimeType: string;
  language?: string;
  prompt?: string;
}

export interface STTResponse {
  text: string;
  confidence?: number;
  language?: string;
  durationSeconds?: number;
  provider: VoiceProvider;
  latencyMs: number;
}

export interface TTSRequest {
  text: string;
  voiceProfile: CharacterVoiceProfile;
  /** Emotional classification from Phase 05 to modulate voice tone */
  emotion?: string;
  /** Output audio format */
  format?: 'mp3' | 'wav' | 'opus';
  /** Stream output if provider supports it */
  stream?: boolean;
  /** Pace multiplier requested by the user (e.g. 0.85 = slower). Honoured ONLY by providers that support it. */
  rateMultiplier?: number;
}

export interface TTSResponse {
  audioBuffer: Buffer;
  mimeType: string;
  durationSeconds?: number;
  provider: VoiceProvider;
  latencyMs: number;
  isDev: boolean;
}

/** Phase 08 per-turn extras produced by the action engine. All optional; absent = Phase 06 behaviour. */
export interface VoiceTurnExtras {
  /** Prompt-level mode override (replaces the default 'friendly'). */
  conversationMode?: string;
  actionContext?: import('@/services/ai/prompt-generator').ActionPromptContext;
  ttsRateMultiplier?: number;
  /** Emotion hint for TTS used when the reply text itself reads as neutral. */
  ttsEmotionHint?: string;
  /** Extra metadata stored on the assistant message. */
  messageMetadata?: Record<string, unknown>;
}

export interface VoiceTurnRequest {
  characterSlug: string;
  conversationId?: string;
  audioBuffer?: Buffer;
  mimeType?: string;
  /** If client did local STT, transcribed text can be supplied directly */
  text?: string;
  /** Optional active conversation mode */
  mode?: string;
  extras?: VoiceTurnExtras;
}

export interface VoiceTurnResponse {
  conversationId: string;
  userTranscript: string;
  aiResponseText: string;
  audioBase64: string;
  audioMimeType: string;
  emotion: {
    label: string;
    intensity: string;
    expression: string;
    suggestedAction: string;
  };
  metrics: {
    sttLatencyMs: number;
    aiLatencyMs: number;
    ttsLatencyMs: number;
    totalLatencyMs: number;
    provider: VoiceProvider;
    isDev: boolean;
  };
}

export interface VoiceSessionState {
  id: string;
  userId: string;
  characterSlug: string;
  status: 'active' | 'completed' | 'failed';
  startedAt: string;
  durationSeconds: number;
  messageCount: number;
}
