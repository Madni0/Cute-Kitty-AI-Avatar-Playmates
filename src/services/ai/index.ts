// =============================================================
// src/services/ai/index.ts
// AI Provider Integration Layer — Cute Kitty
// =============================================================
// Supports:
//   OPENAI_API_KEY          → openai  (gpt-4o-mini)
//   ANTHROPIC_API_KEY       → anthropic (claude-haiku-20240307)
//   AI_PROVIDER_URL + KEY   → custom / local (ollama etc.)
//   Neither                 → dev adapter (mock responses)
// =============================================================

import { detectEmotionRuleBased, buildEmotionMetadata } from './emotion';
import type { EmotionMetadata } from './emotion';

// ─── Re-export EmotionMetadata so callers can import it here ──────────────────
export type { EmotionMetadata };

// ─── Custom Error Types ───────────────────────────────────────────────────────

export class AIProviderError extends Error {
  constructor(
    message: string,
    public readonly provider: string,
    public readonly statusCode?: number,
  ) {
    super(message);
    this.name = 'AIProviderError';
  }
}

export class RateLimitError extends Error {
  constructor(public readonly userId: string) {
    super(`Rate limit exceeded for user ${userId}. Max 60 requests per minute.`);
    this.name = 'RateLimitError';
  }
}

export class AITimeoutError extends Error {
  constructor(public readonly timeoutMs: number) {
    super(`AI request timed out after ${timeoutMs}ms`);
    this.name = 'AITimeoutError';
  }
}

// ─── Public Interfaces ────────────────────────────────────────────────────────

export interface AIMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export interface AIResponse {
  content: string;
  provider: string;
  model: string;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  latencyMs: number;
  emotionMetadata?: EmotionMetadata;
  /** true when using the dev (mock) adapter — no real AI call was made */
  isDev: boolean;
}

export interface StreamChunk {
  delta: string;
  done: boolean;
}

export interface AIServiceConfig {
  provider: 'openai' | 'anthropic' | 'custom' | 'dev';
  model: string;
  maxTokens: number;
  temperature: number;
  timeoutMs: number;
}

// ─── In-memory Rate Limiter ───────────────────────────────────────────────────
// Simple sliding-window counter: max 60 requests per userId per 60 s.

interface RateLimitEntry {
  count: number;
  windowStart: number;
}

const rateLimitStore = new Map<string, RateLimitEntry>();
const RATE_LIMIT_MAX = 60;
const RATE_LIMIT_WINDOW_MS = 60_000;

function checkRateLimit(userId: string): void {
  const now = Date.now();
  const entry = rateLimitStore.get(userId);

  if (!entry || now - entry.windowStart > RATE_LIMIT_WINDOW_MS) {
    rateLimitStore.set(userId, { count: 1, windowStart: now });
    return;
  }

  if (entry.count >= RATE_LIMIT_MAX) {
    throw new RateLimitError(userId);
  }

  entry.count += 1;
}

// ─── Config ───────────────────────────────────────────────────────────────────

/**
 * Derive current AI config from environment variables.
 * Priority: openai → anthropic → custom → dev
 */
export function getAIConfig(): AIServiceConfig {
  const timeoutMs = parseInt(process.env.AI_TIMEOUT_MS ?? '30000', 10);

  if (process.env.OPENAI_API_KEY) {
    return {
      provider: 'openai',
      model: process.env.OPENAI_MODEL ?? 'gpt-4o-mini',
      maxTokens: parseInt(process.env.AI_MAX_TOKENS ?? '1024', 10),
      temperature: parseFloat(process.env.AI_TEMPERATURE ?? '0.8'),
      timeoutMs,
    };
  }

  if (process.env.ANTHROPIC_API_KEY) {
    return {
      provider: 'anthropic',
      model: process.env.ANTHROPIC_MODEL ?? 'claude-haiku-20240307',
      maxTokens: parseInt(process.env.AI_MAX_TOKENS ?? '1024', 10),
      temperature: parseFloat(process.env.AI_TEMPERATURE ?? '0.8'),
      timeoutMs,
    };
  }

  if (process.env.AI_PROVIDER_URL) {
    return {
      provider: 'custom',
      model: process.env.AI_PROVIDER_MODEL ?? 'local-model',
      maxTokens: parseInt(process.env.AI_MAX_TOKENS ?? '1024', 10),
      temperature: parseFloat(process.env.AI_TEMPERATURE ?? '0.8'),
      timeoutMs,
    };
  }

  return {
    provider: 'dev',
    model: 'dev-mock',
    maxTokens: 1024,
    temperature: 0.8,
    timeoutMs,
  };
}

/** Returns true when a real AI provider is configured */
export function isAIConfigured(): boolean {
  return getAIConfig().provider !== 'dev';
}

// ─── Retry Helper ─────────────────────────────────────────────────────────────

const MAX_RETRIES = 2;

async function withRetry<T>(fn: () => Promise<T>): Promise<T> {
  let lastError: Error | undefined;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));

      // Only retry on 429 / 500 provider errors; never on timeout or rate limit
      const isRetryable =
        err instanceof AIProviderError &&
        (err.statusCode === 429 || err.statusCode === 500);

      if (!isRetryable || attempt === MAX_RETRIES) break;

      // Exponential back-off: 500 ms, 1000 ms
      await new Promise((r) => setTimeout(r, 500 * Math.pow(2, attempt)));
    }
  }

  throw lastError;
}

// ─── Abort-Controller Helper ──────────────────────────────────────────────────

function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  return fetch(url, { ...init, signal: controller.signal }).then(
    (res) => { clearTimeout(timer); return res; },
    (err) => {
      clearTimeout(timer);
      if (err instanceof Error && err.name === 'AbortError') {
        throw new AITimeoutError(timeoutMs);
      }
      throw err;
    },
  );
}

// ─── OpenAI Adapter ───────────────────────────────────────────────────────────

interface OpenAIChatResponse {
  id: string;
  choices: Array<{
    message: { role: string; content: string };
    finish_reason: string;
  }>;
  usage: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
  model: string;
}

async function callOpenAI(
  messages: AIMessage[],
  config: AIServiceConfig,
): Promise<AIResponse> {
  const url = 'https://api.openai.com/v1/chat/completions';
  const startMs = Date.now();

  const response = await fetchWithTimeout(
    url,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: config.model,
        messages,
        max_tokens: config.maxTokens,
        temperature: config.temperature,
        stream: false,
      }),
    },
    config.timeoutMs,
  );

  if (!response.ok) {
    const body = await response.text().catch(() => '');
    throw new AIProviderError(
      `OpenAI API error ${response.status}: ${body.slice(0, 300)}`,
      'openai',
      response.status,
    );
  }

  const data = (await response.json()) as OpenAIChatResponse;
  const content = data.choices[0]?.message?.content ?? '';
  const latencyMs = Date.now() - startMs;

  const emotionAnalysis = detectEmotionRuleBased(content);
  const emotionMetadata = buildEmotionMetadata(emotionAnalysis);

  return {
    content,
    provider: 'openai',
    model: data.model ?? config.model,
    promptTokens: data.usage?.prompt_tokens ?? 0,
    completionTokens: data.usage?.completion_tokens ?? 0,
    totalTokens: data.usage?.total_tokens ?? 0,
    latencyMs,
    emotionMetadata,
    isDev: false,
  };
}

async function* streamOpenAI(
  messages: AIMessage[],
  config: AIServiceConfig,
): AsyncGenerator<StreamChunk> {
  const url = 'https://api.openai.com/v1/chat/completions';

  const response = await fetchWithTimeout(
    url,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: config.model,
        messages,
        max_tokens: config.maxTokens,
        temperature: config.temperature,
        stream: true,
      }),
    },
    config.timeoutMs,
  );

  if (!response.ok) {
    const body = await response.text().catch(() => '');
    throw new AIProviderError(
      `OpenAI streaming error ${response.status}: ${body.slice(0, 300)}`,
      'openai',
      response.status,
    );
  }

  const reader = response.body?.getReader();
  if (!reader) throw new AIProviderError('No response body from OpenAI', 'openai');

  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || !trimmed.startsWith('data: ')) continue;
      const data = trimmed.slice(6);
      if (data === '[DONE]') {
        yield { delta: '', done: true };
        return;
      }
      try {
        const parsed = JSON.parse(data) as {
          choices: Array<{ delta: { content?: string }; finish_reason: string | null }>;
        };
        const delta = parsed.choices[0]?.delta?.content ?? '';
        const finished = parsed.choices[0]?.finish_reason === 'stop';
        if (delta) yield { delta, done: false };
        if (finished) {
          yield { delta: '', done: true };
          return;
        }
      } catch {
        // malformed SSE line — skip
      }
    }
  }

  yield { delta: '', done: true };
}

// ─── Anthropic Adapter ────────────────────────────────────────────────────────

interface AnthropicMessagesResponse {
  id: string;
  content: Array<{ type: string; text: string }>;
  model: string;
  usage: {
    input_tokens: number;
    output_tokens: number;
  };
}

/** Anthropic requires system messages to be passed separately */
function splitSystemMessages(messages: AIMessage[]): {
  system: string | undefined;
  userMessages: Array<{ role: 'user' | 'assistant'; content: string }>;
} {
  const systemParts: string[] = [];
  const userMessages: Array<{ role: 'user' | 'assistant'; content: string }> = [];

  for (const msg of messages) {
    if (msg.role === 'system') {
      systemParts.push(msg.content);
    } else {
      userMessages.push({ role: msg.role, content: msg.content });
    }
  }

  return {
    system: systemParts.length > 0 ? systemParts.join('\n\n') : undefined,
    userMessages,
  };
}

async function callAnthropic(
  messages: AIMessage[],
  config: AIServiceConfig,
): Promise<AIResponse> {
  const url = 'https://api.anthropic.com/v1/messages';
  const startMs = Date.now();
  const { system, userMessages } = splitSystemMessages(messages);

  const response = await fetchWithTimeout(
    url,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY ?? '',
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: config.model,
        max_tokens: config.maxTokens,
        temperature: config.temperature,
        ...(system ? { system } : {}),
        messages: userMessages,
      }),
    },
    config.timeoutMs,
  );

  if (!response.ok) {
    const body = await response.text().catch(() => '');
    throw new AIProviderError(
      `Anthropic API error ${response.status}: ${body.slice(0, 300)}`,
      'anthropic',
      response.status,
    );
  }

  const data = (await response.json()) as AnthropicMessagesResponse;
  const content = data.content.find((b) => b.type === 'text')?.text ?? '';
  const latencyMs = Date.now() - startMs;

  const emotionAnalysis = detectEmotionRuleBased(content);
  const emotionMetadata = buildEmotionMetadata(emotionAnalysis);

  return {
    content,
    provider: 'anthropic',
    model: data.model ?? config.model,
    promptTokens: data.usage?.input_tokens ?? 0,
    completionTokens: data.usage?.output_tokens ?? 0,
    totalTokens: (data.usage?.input_tokens ?? 0) + (data.usage?.output_tokens ?? 0),
    latencyMs,
    emotionMetadata,
    isDev: false,
  };
}

async function* streamAnthropic(
  messages: AIMessage[],
  config: AIServiceConfig,
): AsyncGenerator<StreamChunk> {
  const url = 'https://api.anthropic.com/v1/messages';
  const { system, userMessages } = splitSystemMessages(messages);

  const response = await fetchWithTimeout(
    url,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY ?? '',
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: config.model,
        max_tokens: config.maxTokens,
        temperature: config.temperature,
        ...(system ? { system } : {}),
        messages: userMessages,
        stream: true,
      }),
    },
    config.timeoutMs,
  );

  if (!response.ok) {
    const body = await response.text().catch(() => '');
    throw new AIProviderError(
      `Anthropic streaming error ${response.status}: ${body.slice(0, 300)}`,
      'anthropic',
      response.status,
    );
  }

  const reader = response.body?.getReader();
  if (!reader) throw new AIProviderError('No response body from Anthropic', 'anthropic');

  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || !trimmed.startsWith('data: ')) continue;
      const data = trimmed.slice(6);
      try {
        const parsed = JSON.parse(data) as {
          type: string;
          delta?: { type: string; text?: string };
          index?: number;
        };
        if (parsed.type === 'content_block_delta' && parsed.delta?.text) {
          yield { delta: parsed.delta.text, done: false };
        } else if (parsed.type === 'message_stop') {
          yield { delta: '', done: true };
          return;
        }
      } catch {
        // malformed SSE line — skip
      }
    }
  }

  yield { delta: '', done: true };
}

// ─── Custom / Local Provider Adapter ─────────────────────────────────────────
// Expects an OpenAI-compatible chat/completions endpoint at AI_PROVIDER_URL/chat

async function callCustom(
  messages: AIMessage[],
  config: AIServiceConfig,
): Promise<AIResponse> {
  const baseUrl = (process.env.AI_PROVIDER_URL ?? '').replace(/\/$/, '');
  const url = `${baseUrl}/chat`;
  const startMs = Date.now();

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (process.env.AI_PROVIDER_KEY) {
    headers['Authorization'] = `Bearer ${process.env.AI_PROVIDER_KEY}`;
  }

  const response = await fetchWithTimeout(
    url,
    {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: config.model,
        messages,
        max_tokens: config.maxTokens,
        temperature: config.temperature,
        stream: false,
      }),
    },
    config.timeoutMs,
  );

  if (!response.ok) {
    const body = await response.text().catch(() => '');
    throw new AIProviderError(
      `Custom provider error ${response.status}: ${body.slice(0, 300)}`,
      'custom',
      response.status,
    );
  }

  // Accept OpenAI-compatible response shape
  const data = (await response.json()) as OpenAIChatResponse;
  const content = data.choices?.[0]?.message?.content ?? '';
  const latencyMs = Date.now() - startMs;

  const emotionAnalysis = detectEmotionRuleBased(content);
  const emotionMetadata = buildEmotionMetadata(emotionAnalysis);

  return {
    content,
    provider: 'custom',
    model: data.model ?? config.model,
    promptTokens: data.usage?.prompt_tokens ?? 0,
    completionTokens: data.usage?.completion_tokens ?? 0,
    totalTokens: data.usage?.total_tokens ?? 0,
    latencyMs,
    emotionMetadata,
    isDev: false,
  };
}

async function* streamCustom(
  messages: AIMessage[],
  config: AIServiceConfig,
): AsyncGenerator<StreamChunk> {
  const baseUrl = (process.env.AI_PROVIDER_URL ?? '').replace(/\/$/, '');
  const url = `${baseUrl}/chat`;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (process.env.AI_PROVIDER_KEY) {
    headers['Authorization'] = `Bearer ${process.env.AI_PROVIDER_KEY}`;
  }

  const response = await fetchWithTimeout(
    url,
    {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: config.model,
        messages,
        max_tokens: config.maxTokens,
        temperature: config.temperature,
        stream: true,
      }),
    },
    config.timeoutMs,
  );

  if (!response.ok) {
    const body = await response.text().catch(() => '');
    throw new AIProviderError(
      `Custom provider streaming error ${response.status}: ${body.slice(0, 300)}`,
      'custom',
      response.status,
    );
  }

  // Delegate to the same SSE reader as OpenAI (compatible format assumed)
  const reader = response.body?.getReader();
  if (!reader) throw new AIProviderError('No response body from custom provider', 'custom');

  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || !trimmed.startsWith('data: ')) continue;
      const data = trimmed.slice(6);
      if (data === '[DONE]') {
        yield { delta: '', done: true };
        return;
      }
      try {
        const parsed = JSON.parse(data) as {
          choices: Array<{ delta: { content?: string }; finish_reason: string | null }>;
        };
        const delta = parsed.choices?.[0]?.delta?.content ?? '';
        const finished = parsed.choices?.[0]?.finish_reason === 'stop';
        if (delta) yield { delta, done: false };
        if (finished) {
          yield { delta: '', done: true };
          return;
        }
      } catch {
        // malformed SSE line — skip
      }
    }
  }

  yield { delta: '', done: true };
}

// ─── Dev (Mock) Adapter ───────────────────────────────────────────────────────

function devMockContent(messages: AIMessage[]): string {
  // Try to extract character name from system message
  const systemMsg = messages.find((m) => m.role === 'system');
  const characterName =
    systemMsg?.content.match(/You are ([^,.]+)/i)?.[1]?.trim() ??
    'your AI companion';

  const lastUser = [...messages].reverse().find((m) => m.role === 'user')?.content ?? '';
  const preview = lastUser.slice(0, 60) + (lastUser.length > 60 ? '…' : '');

  return (
    `[DEV MODE] No AI provider configured. This is a placeholder response from ${characterName}. ` +
    `You said: "${preview}". ` +
    `To enable real AI, add OPENAI_API_KEY or ANTHROPIC_API_KEY to your .env.local file.`
  );
}

function callDev(messages: AIMessage[], config: AIServiceConfig): AIResponse {
  const content = devMockContent(messages);
  const emotionAnalysis = detectEmotionRuleBased(content);
  const emotionMetadata = buildEmotionMetadata(emotionAnalysis);

  return {
    content,
    provider: 'dev',
    model: config.model,
    promptTokens: 0,
    completionTokens: 0,
    totalTokens: 0,
    latencyMs: 0,
    emotionMetadata,
    isDev: true,
  };
}

async function* streamDev(
  messages: AIMessage[],
  config: AIServiceConfig,
): AsyncGenerator<StreamChunk> {
  const content = devMockContent(messages);

  // Emit word-by-word to simulate streaming
  const words = content.split(' ');
  for (const word of words) {
    await new Promise((r) => setTimeout(r, 30));
    yield { delta: word + ' ', done: false };
  }
  yield { delta: '', done: true };

  void config; // suppress unused warning
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Non-streaming chat completion.
 *
 * @param messages  Conversation messages (system, user, assistant turns)
 * @param config    Optional partial overrides for the resolved AI config
 * @param userId    Optional user ID for rate limiting (pass when available)
 */
export async function chatCompletion(
  messages: AIMessage[],
  config?: Partial<AIServiceConfig>,
  userId?: string,
): Promise<AIResponse> {
  if (userId) checkRateLimit(userId);

  const resolved: AIServiceConfig = { ...getAIConfig(), ...config };

  switch (resolved.provider) {
    case 'openai':
      return withRetry(() => callOpenAI(messages, resolved));
    case 'anthropic':
      return withRetry(() => callAnthropic(messages, resolved));
    case 'custom':
      return withRetry(() => callCustom(messages, resolved));
    case 'dev':
    default:
      return callDev(messages, resolved);
  }
}

/**
 * Streaming chat completion — returns an async generator of {@link StreamChunk}.
 *
 * @example
 * ```ts
 * for await (const chunk of chatCompletionStream(messages)) {
 *   if (chunk.done) break;
 *   process.stdout.write(chunk.delta);
 * }
 * ```
 */
export async function* chatCompletionStream(
  messages: AIMessage[],
  config?: Partial<AIServiceConfig>,
  userId?: string,
): AsyncGenerator<StreamChunk> {
  if (userId) checkRateLimit(userId);

  const resolved: AIServiceConfig = { ...getAIConfig(), ...config };

  switch (resolved.provider) {
    case 'openai':
      yield* streamOpenAI(messages, resolved);
      break;
    case 'anthropic':
      yield* streamAnthropic(messages, resolved);
      break;
    case 'custom':
      yield* streamCustom(messages, resolved);
      break;
    case 'dev':
    default:
      yield* streamDev(messages, resolved);
  }
}
