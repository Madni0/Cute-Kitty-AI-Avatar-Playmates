// =============================================================
// Conversation Types
// =============================================================

export interface ConversationMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: string;
  /** Optional metadata (e.g., emotion, action triggered) */
  metadata?: Record<string, unknown>;
}

export interface Conversation {
  id: string;
  userId: string;
  characterSlug: string;
  messages: ConversationMessage[];
  createdAt: string;
  updatedAt: string;
  /** Summary for long-term memory */
  summary?: string;
}
