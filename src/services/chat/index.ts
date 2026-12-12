// =============================================================
// src/services/chat/index.ts
// Text chat engine (Phase 08.1). Provider-independent: all model calls go through services/ai.
// Never fabricates a reply: if no real AI provider is configured the request fails with
// AI_NOT_CONFIGURED (the dev/mock adapter is deliberately NOT used for user chat).
// =============================================================

import { prisma } from '@/lib/db';
import { ApiError } from '@/lib/api-error';
import { enforceRateLimit } from '@/lib/rate-limit';
import { assertAiAccess } from '@/lib/access';
import type { SessionUser } from '@/lib/auth';
import {
  chatCompletion,
  chatCompletionStream,
  isAIConfigured,
  getAIConfig,
  AIProviderError,
  AITimeoutError,
  RateLimitError,
  type AIMessage,
} from '@/services/ai';
import { generateSystemPrompt } from '@/services/ai/prompt-generator';
import { applyGreetingPreference, buildPreferenceSection, getPreferences, resolveEffective } from '@/services/personalization';
import { resolvePersonality, requireEnabledCharacter } from '@/services/ai/personality-store';
import {
  addMemory,
  deleteAllMemories,
  getMemoryLines,
  isMemoryEnabled,
  parseMemoryCommand,
} from '@/services/ai/memory';
import { INTERACTION_MODES, type InteractionMode } from '@/services/avatar/actions/registry';
import { MODE_TO_CONVERSATION, characterSupportsMode, supportedModesFor } from '@/services/avatar/actions/modes';
import {
  BLOCKED_MESSAGE,
  CRISIS_MESSAGE,
  SAFE_REPLACEMENT_MESSAGE,
  logModeration,
  screenAssistantReply,
  screenUserMessage,
} from '@/services/moderation';

export const MAX_MESSAGE_LENGTH = 2000;
const HISTORY_WINDOW = 20;
const CHAT_RATE = { limit: 20, windowMs: 60_000 };

export interface MessageDTO {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  /** 'ai' = produced by the model; 'app' = written by the application (crisis/memory notices). */
  origin: 'user' | 'ai' | 'app';
}

export interface ConversationDTO {
  id: string;
  characterSlug: string;
  characterName: string;
  title: string;
  mode: InteractionMode;
  createdAt: string;
  updatedAt: string;
  lastMessage?: string | null;
  messageCount?: number;
}

function toMessage(m: { id: string; role: string; content: string; createdAt: Date; metadata: unknown }): MessageDTO {
  const meta = (m.metadata ?? {}) as { origin?: string };
  return {
    id: m.id,
    role: m.role === 'USER' ? 'user' : 'assistant',
    content: m.content,
    createdAt: m.createdAt.toISOString(),
    origin: m.role === 'USER' ? 'user' : meta.origin === 'app' ? 'app' : 'ai',
  };
}

function asMode(v: string): InteractionMode {
  return (INTERACTION_MODES as readonly string[]).includes(v) ? (v as InteractionMode) : 'normal';
}

type ConvRow = {
  id: string;
  title: string | null;
  mode: string;
  createdAt: Date;
  updatedAt: Date;
  character: { slug: string; displayName: string };
};

function toConversation(c: ConvRow, extra?: Partial<ConversationDTO>): ConversationDTO {
  return {
    id: c.id,
    characterSlug: c.character.slug,
    characterName: c.character.displayName,
    title: c.title ?? `Chat with ${c.character.displayName}`,
    mode: asMode(c.mode),
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
    ...extra,
  };
}

export interface ChatStatus {
  aiConfigured: boolean;
  provider: string | null;
}

export function chatStatus(): ChatStatus {
  const ok = isAIConfigured();
  return { aiConfigured: ok, provider: ok ? getAIConfig().provider : null };
}

// ---------- Conversation CRUD (always scoped to the owner) -------------------

async function ownedConversation(userId: string, id: string) {
  const conv = await prisma.conversation.findFirst({
    where: { id, userId },
    include: { character: { select: { id: true, slug: true, displayName: true, status: true } } },
  });
  if (!conv) throw new ApiError('CONVERSATION_NOT_FOUND', 'Conversation not found.', 404);
  return conv;
}

export async function listConversations(userId: string, characterSlug?: string): Promise<ConversationDTO[]> {
  const rows = await prisma.conversation.findMany({
    where: { userId, ...(characterSlug ? { character: { slug: characterSlug } } : {}) },
    orderBy: { updatedAt: 'desc' },
    take: 100,
    include: {
      character: { select: { slug: true, displayName: true } },
      messages: { orderBy: { createdAt: 'desc' }, take: 1, select: { content: true } },
      _count: { select: { messages: true } },
    },
  });
  return rows.map((c) =>
    toConversation(c, {
      lastMessage: c.messages[0]?.content.slice(0, 120) ?? null,
      messageCount: c._count.messages,
    })
  );
}

export async function createConversation(user: SessionUser, characterSlug: string, mode?: string) {
  assertAiAccess(user);
  const character = await requireEnabledCharacter(characterSlug);
  // No explicit mode: start from the user's preferred mode (account-wide or per character), if this character supports it.
  const eff = await resolveEffective(user.id, character.id, characterSlug, await isMemoryEnabled(user.id));
  const m = asMode(mode ?? eff.defaultMode);
  if (mode !== undefined && mode !== m) throw new ApiError('VALIDATION_ERROR', 'Unknown conversation mode.', 422);
  const personality = await resolvePersonality(characterSlug);
  if (!characterSupportsMode(personality, m)) {
    throw new ApiError('VALIDATION_ERROR', `${character.displayName} does not support that mode.`, 422);
  }
  const conv = await prisma.conversation.create({
    data: { userId: user.id, characterId: character.id, mode: m },
    include: { character: { select: { slug: true, displayName: true } } },
  });
  return { conversation: toConversation(conv), greeting: applyGreetingPreference(personality?.greeting ?? null, eff.greetingPreference, user.displayName) };
}

/** Greeting after the user's greeting preference (none / character / personalised with their name). */
export async function greetingFor(userId: string, greeting: string | null): Promise<string | null> {
  const [prefs, u] = await Promise.all([getPreferences(userId), prisma.user.findUnique({ where: { id: userId }, select: { displayName: true } })]);
  return applyGreetingPreference(greeting, prefs.greetingPreference, u?.displayName ?? null);
}

export async function getConversation(userId: string, id: string) {
  const conv = await ownedConversation(userId, id);
  const [messages, personality] = await Promise.all([
    prisma.conversationMessage.findMany({ where: { conversationId: id }, orderBy: { createdAt: 'asc' }, take: 500 }),
    resolvePersonality(conv.character.slug),
  ]);
  return {
    conversation: toConversation(conv),
    messages: messages.map(toMessage),
    greeting: await greetingFor(userId, personality?.greeting ?? null),
    supportedModes: supportedModesFor(personality),
    characterEnabled: conv.character.status !== 'DISABLED',
  };
}

export async function updateConversation(userId: string, id: string, patch: { mode?: string; title?: string }) {
  const conv = await ownedConversation(userId, id);
  const data: { mode?: string; title?: string } = {};
  if (patch.mode !== undefined) {
    const m = asMode(patch.mode);
    if (m !== patch.mode) throw new ApiError('VALIDATION_ERROR', 'Unknown conversation mode.', 422);
    const personality = await resolvePersonality(conv.character.slug);
    if (!characterSupportsMode(personality, m)) {
      throw new ApiError('VALIDATION_ERROR', `${conv.character.displayName} does not support that mode.`, 422);
    }
    data.mode = m;
  }
  if (patch.title !== undefined) data.title = patch.title.trim().slice(0, 80) || undefined;
  const updated = await prisma.conversation.update({
    where: { id },
    data,
    include: { character: { select: { slug: true, displayName: true } } },
  });
  return toConversation(updated);
}

export async function deleteConversation(userId: string, id: string): Promise<void> {
  await ownedConversation(userId, id);
  await prisma.conversation.delete({ where: { id } }); // messages cascade
}

// ---------- Sending messages ---------------------------------------------------

type Prepared =
  | { kind: 'app_reply'; userMessage: MessageDTO; assistantMessage: MessageDTO; conversation: ConversationDTO }
  | {
      kind: 'model';
      conversationId: string;
      characterId: string;
      userMessageId: string;
      userMessage: MessageDTO;
      messages: AIMessage[];
      convRow: ConvRow;
      maxTokens: number;
    };

function validateContent(raw: unknown): string {
  if (typeof raw !== 'string') throw new ApiError('VALIDATION_ERROR', 'Message must be text.', 422);
  const content = raw.replace(/\u0000/g, '').trim();
  if (content.length === 0) throw new ApiError('VALIDATION_ERROR', 'Message cannot be empty.', 422);
  if (content.length > MAX_MESSAGE_LENGTH) {
    throw new ApiError('VALIDATION_ERROR', `Message must be ${MAX_MESSAGE_LENGTH} characters or fewer.`, 422);
  }
  return content;
}

async function saveAppReply(convId: string, userContent: string, reply: string, kind: string) {
  const userRow = await prisma.conversationMessage.create({
    data: { conversationId: convId, role: 'USER', content: userContent },
  });
  const assistantRow = await prisma.conversationMessage.create({
    data: { conversationId: convId, role: 'ASSISTANT', content: reply, metadata: { origin: 'app', kind } },
  });
  return { userMessage: toMessage(userRow), assistantMessage: toMessage(assistantRow) };
}

async function prepare(user: SessionUser, conversationId: string, rawContent: unknown): Promise<Prepared> {
  const conv = await ownedConversation(user.id, conversationId);
  if (conv.character.status === 'DISABLED') {
    throw new ApiError('CHARACTER_DISABLED', 'This character is currently unavailable.', 403);
  }
  assertAiAccess(user);
  enforceRateLimit(`chat:${user.id}`, CHAT_RATE.limit, CHAT_RATE.windowMs);
  const content = validateContent(rawContent);
  if (!isAIConfigured()) {
    throw new ApiError(
      'AI_NOT_CONFIGURED',
      'The AI service is not configured on this server, so characters cannot reply yet.',
      503
    );
  }

  const verdict = screenUserMessage(content);
  if (verdict.action === 'block') {
    await logModeration({ userId: user.id, surface: 'chat', direction: 'input', category: verdict.category, action: 'blocked' });
    throw new ApiError('CONTENT_BLOCKED', BLOCKED_MESSAGE, 422, { category: verdict.category });
  }

  const convDto = toConversation(conv);
  const touch = (title?: string) =>
    prisma.conversation.update({ where: { id: conv.id }, data: { updatedAt: new Date(), ...(title ? { title } : {}) } });
  const needsTitle = !conv.title;
  const titleFrom = content.slice(0, 60);

  if (verdict.action === 'crisis') {
    await logModeration({ userId: user.id, surface: 'chat', direction: 'input', category: verdict.category, action: 'crisis_message' });
    const saved = await saveAppReply(conv.id, content, CRISIS_MESSAGE, 'crisis');
    await touch(needsTitle ? titleFrom : undefined);
    return { kind: 'app_reply', ...saved, conversation: convDto };
  }

  const command = parseMemoryCommand(content);
  if (command) {
    let reply: string;
    if (command.type === 'forget_all') {
      const n = await deleteAllMemories(user.id, conv.character.slug);
      reply = n > 0 ? `Done. I deleted ${n} saved ${n === 1 ? 'memory' : 'memories'} for this character.` : 'There was nothing saved to delete.';
    } else {
      try {
        await addMemory(user.id, conv.character.slug, command.value, 'chat_command');
        reply = 'Saved. I will remember that for this character, and you can view or delete it any time on your Memory page.';
      } catch (e) {
        if (e instanceof ApiError && (e.code === 'MEMORY_DISABLED' || e.code === 'MEMORY_REJECTED' || e.code === 'VALIDATION_ERROR')) {
          reply =
            e.code === 'MEMORY_DISABLED'
              ? "Memory is switched off, so I didn't save that. You can turn it on from your Memory page."
              : `I didn't save that. ${e.message}`;
        } else throw e;
      }
    }
    const saved = await saveAppReply(conv.id, content, reply, 'memory');
    await touch(needsTitle ? titleFrom : undefined);
    return { kind: 'app_reply', ...saved, conversation: convDto };
  }

  const personality = await resolvePersonality(conv.character.slug);
  if (!personality) throw new ApiError('CHARACTER_NOT_FOUND', 'Character personality not found.', 404);

  const userRow = await prisma.conversationMessage.create({
    data: { conversationId: conv.id, role: 'USER', content },
  });
  const [recent, total, memoryOn] = await Promise.all([
    prisma.conversationMessage.findMany({
      where: { conversationId: conv.id },
      orderBy: { createdAt: 'desc' },
      take: HISTORY_WINDOW,
    }),
    prisma.conversationMessage.count({ where: { conversationId: conv.id } }),
    isMemoryEnabled(user.id),
  ]);
  const eff = await resolveEffective(user.id, conv.character.id, conv.character.slug, memoryOn);
  const memories = eff.useMemory ? await getMemoryLines(user.id, conv.character.id) : [];
  const systemPrompt = generateSystemPrompt({
    character: personality,
    conversationMode: MODE_TO_CONVERSATION[asMode(conv.mode)],
    userDisplayName: user.displayName ? user.displayName.replace(/[\r\n]+/g, ' ').slice(0, 40) : undefined,
    messageCount: total,
    recentMemories: memories,
    memoryEnabled: eff.useMemory,
    preferenceSection: buildPreferenceSection(eff.directives),
  });
  const history: AIMessage[] = recent.reverse().map((m) => ({
    role: m.role === 'USER' ? 'user' : 'assistant',
    content: m.content,
  }));
  if (needsTitle) await touch(titleFrom);
  return {
    kind: 'model',
    conversationId: conv.id,
    characterId: conv.character.id,
    userMessageId: userRow.id,
    userMessage: toMessage(userRow),
    messages: [{ role: 'system', content: systemPrompt }, ...history],
    convRow: conv,
    maxTokens: eff.maxTokens,
  };
}

function mapProviderError(e: unknown): ApiError {
  if (e instanceof ApiError) return e;
  if (e instanceof RateLimitError) return new ApiError('RATE_LIMITED', 'Too many requests. Please slow down.', 429, { retryAfterSec: 30 });
  if (e instanceof AITimeoutError) return new ApiError('AI_PROVIDER_ERROR', 'The AI service took too long to respond. Please try again.', 504);
  if (e instanceof AIProviderError) return new ApiError('AI_PROVIDER_ERROR', 'The AI service returned an error. Please try again.', 502);
  return new ApiError('AI_PROVIDER_ERROR', 'The AI service is unavailable. Please try again.', 502);
}

async function logUsage(userId: string, p: Extract<Prepared, { kind: 'model' }>, r: { provider: string; model: string; promptTokens: number; completionTokens: number; totalTokens: number; latencyMs: number } | null, error?: string) {
  try {
    const cfg = getAIConfig();
    await prisma.aIUsageLog.create({
      data: {
        userId,
        characterId: p.characterId,
        conversationId: p.conversationId,
        provider: r?.provider ?? cfg.provider,
        model: r?.model ?? cfg.model,
        promptTokens: r?.promptTokens ?? 0,
        completionTokens: r?.completionTokens ?? 0,
        totalTokens: r?.totalTokens ?? 0,
        latencyMs: r?.latencyMs ?? null,
        success: !error,
        errorMessage: error ?? null,
      },
    });
    if (!error) await prisma.usageRecord.create({ data: { userId, type: 'message', quantity: 1 } });
  } catch {
    // Usage logging must not break chat.
  }
}

async function discardUserMessage(id: string) {
  await prisma.conversationMessage.deleteMany({ where: { id } }).catch(() => undefined);
}

async function finishReply(userId: string, p: Extract<Prepared, { kind: 'model' }>, text: string): Promise<{ assistantMessage: MessageDTO; replaced: boolean }> {
  let content = text.trim();
  let replaced = false;
  if (!content) throw new ApiError('AI_PROVIDER_ERROR', 'The AI service returned an empty reply. Please try again.', 502);
  if (!screenAssistantReply(content).ok) {
    await logModeration({ userId, surface: 'chat', direction: 'output', category: 'minor_sexual', action: 'replaced' });
    content = SAFE_REPLACEMENT_MESSAGE;
    replaced = true;
  }
  const row = await prisma.conversationMessage.create({
    data: {
      conversationId: p.conversationId,
      role: 'ASSISTANT',
      content,
      metadata: replaced ? { origin: 'app', kind: 'moderation_replacement' } : { origin: 'ai' },
    },
  });
  await prisma.conversation.update({ where: { id: p.conversationId }, data: { updatedAt: new Date() } });
  return { assistantMessage: toMessage(row), replaced };
}

export async function sendMessage(user: SessionUser, conversationId: string, content: unknown) {
  const prep = await prepare(user, conversationId, content);
  if (prep.kind === 'app_reply') {
    return { userMessage: prep.userMessage, assistantMessage: prep.assistantMessage, conversation: prep.conversation };
  }
  try {
    const res = await chatCompletion(prep.messages, { maxTokens: prep.maxTokens }, user.id);
    const { assistantMessage } = await finishReply(user.id, prep, res.content);
    await logUsage(user.id, prep, res);
    return { userMessage: prep.userMessage, assistantMessage, conversation: toConversation(prep.convRow) };
  } catch (e) {
    await discardUserMessage(prep.userMessageId);
    const err = mapProviderError(e);
    await logUsage(user.id, prep, null, err.code);
    throw err;
  }
}

export type ChatStreamEvent =
  | { type: 'user'; message: MessageDTO }
  | { type: 'delta'; text: string }
  | { type: 'replace'; text: string }
  | { type: 'done'; message: MessageDTO }
  | { type: 'error'; code: string; message: string };

/**
 * Streams a reply. Pre-flight failures (auth, access, validation, moderation, AI not configured)
 * throw ApiError BEFORE the first event so the route can return a normal HTTP error.
 */
export async function streamMessage(
  user: SessionUser,
  conversationId: string,
  content: unknown
): Promise<AsyncGenerator<ChatStreamEvent>> {
  const prep = await prepare(user, conversationId, content);
  return (async function* () {
    if (prep.kind === 'app_reply') {
      yield { type: 'user', message: prep.userMessage };
      yield { type: 'done', message: prep.assistantMessage };
      return;
    }
    yield { type: 'user', message: prep.userMessage };
    let full = '';
    try {
      for await (const chunk of chatCompletionStream(prep.messages, { maxTokens: prep.maxTokens }, user.id)) {
        if (chunk.delta) {
          full += chunk.delta;
          yield { type: 'delta', text: chunk.delta };
        }
        if (chunk.done) break;
      }
      const { assistantMessage, replaced } = await finishReply(user.id, prep, full);
      if (replaced) yield { type: 'replace', text: assistantMessage.content };
      await logUsage(user.id, prep, null);
      yield { type: 'done', message: assistantMessage };
    } catch (e) {
      await discardUserMessage(prep.userMessageId);
      const err = mapProviderError(e);
      await logUsage(user.id, prep, null, err.code);
      yield { type: 'error', code: err.code, message: err.message };
    }
  })();
}
