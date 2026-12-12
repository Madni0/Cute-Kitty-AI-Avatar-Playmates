// =============================================================
// Character Types — Central type definitions for all characters
// =============================================================

/** Unique slug identifier for each official character */
export type CharacterSlug =
  | 'cute-kitty'
  | 'date-mate'
  | 'fairy-roleplay'
  | 'girlfriend'
  | 'lingerie-model-mature'
  | 'lingerie-model-young'
  | 'office-girl'
  | 'poolside-playmate'
  | 'space-fantasy'
  | 'vegas-showgirl'
  | 'cali-girl'
  | 'irish-waitress';

/** Voice configuration for a character */
export interface CharacterVoiceConfig {
  /** Voice provider (e.g., 'elevenlabs', 'azure', 'openai') */
  provider?: string;
  /** Voice ID from the provider */
  voiceId?: string;
  /** Language / locale code */
  locale?: string;
  /** Speaking rate (0.5–2.0) */
  rate?: number;
  /** Pitch adjustment (-1.0 to 1.0) */
  pitch?: number;
}

/** AI model configuration for a character */
export interface CharacterAIConfig {
  /** AI model provider */
  provider?: string;
  /** Model identifier */
  model?: string;
  /** System prompt / behavior instructions */
  systemPrompt?: string;
  /** Temperature for response generation */
  temperature?: number;
  /** Maximum response tokens */
  maxTokens?: number;
}

/** Availability status for a character */
export type CharacterStatus = 'available' | 'coming-soon' | 'premium' | 'disabled';

/** Core character definition */
export interface Character {
  /** Unique slug identifier */
  slug: CharacterSlug | string;
  /** Display name shown in the UI */
  displayName: string;
  /** Short character description */
  description: string;
  /** Detailed personality description — to be provided later */
  personality?: string;
  /** Path to the character's reference/profile image */
  referenceImage: string;
  /** Path to the character's preview video */
  previewVideo?: string;
  /** Voice configuration */
  voiceConfig?: CharacterVoiceConfig;
  /** Behavior instructions for AI interactions */
  behaviorInstructions?: string;
  /** AI model configuration */
  aiConfig?: CharacterAIConfig;
  /** Current availability status */
  status: CharacterStatus;
  /** Display order on the grid (lower = first) */
  order: number;
  /** Tags for filtering/categorization */
  tags?: string[];
  /** Whether this is a custom user-created character */
  isCustom?: boolean;
  /** ISO timestamp of creation */
  createdAt?: string;
  /** ISO timestamp of last update */
  updatedAt?: string;
}

/** Preview card data (subset used in grid views) */
export interface CharacterPreview {
  slug: string;
  displayName: string;
  description: string;
  referenceImage: string;
  status: CharacterStatus;
  order: number;
  tags?: string[];
}
