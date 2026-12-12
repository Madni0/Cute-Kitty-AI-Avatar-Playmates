// src/services/ai/memory.ts
// Memory (Phase 08.1).
//   Short-term  = the recent message window of the current conversation (see services/chat).
//   Long-term   = ConversationMemory rows, per user + character, ONLY when the user has switched
//                 memory on (AccountSettings.memoryEnabled, default off). Entries are created by the
//                 user (memory page or an explicit "remember that ..." message), are never inferred
//                 silently, and can be viewed and deleted at any time.
// Sensitive data is rejected rather than stored.

import { prisma } from '@/lib/db';
import { ApiError } from '@/lib/api-error';
import { hasMinorCue } from '@/services/avatar/actions/safety';
import { logModeration } from '@/services/moderation';

export const MAX_MEMORIES_PER_CHARACTER = 50;
export const MAX_MEMORY_LENGTH = 300;

export interface MemoryEntry {
  id: string;
  key: string;
  value: string;
  scope: string;
  approved: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const SENSITIVE: { re: RegExp; why: string }[] = [
  { re: /[\w.+-]+@[\w-]+\.[\w.-]+/, why: 'an email address' },
  { re: /(?:\+?\d[\s().-]?){9,}/, why: 'a phone-like or long number' },
  { re: /\b(?:\d[ -]?){13,19}\b/, why: 'a card-like number' },
  { re: /\b\d{3}-\d{2}-\d{4}\b/, why: 'an ID-like number' },
  { re: /\b(password|passcode|pin code|\bpin\b|cvv|secret key|api key|token|seed phrase)\b/i, why: 'a password or secret' },
  { re: /\b\d{1,5}\s+\w+(?:\s\w+)?\s+(street|st|road|rd|avenue|ave|lane|ln|drive|dr|boulevard|blvd)\b/i, why: 'a street address' },
  { re: /\b(diagnos\w+|medication|prescri\w+|passport|social security|bank account|iban|credit card|salary|tax id)\b/i, why: 'health, financial or identity details' },
];

/** Returns the reason a text must not be stored, or null if acceptable. */
export function screenMemoryText(value: string): string | null {
  for (const s of SENSITIVE) if (s.re.test(value)) return `For your privacy I can't store ${s.why}.`;
  if (hasMinorCue(value)) return 'That cannot be stored.';
  return null;
}

export async function isMemoryEnabled(userId: string): Promise<boolean> {
  const s = await prisma.accountSettings.findUnique({ where: { userId }, select: { memoryEnabled: true } });
  return s?.memoryEnabled === true;
}

export async function setMemoryEnabled(userId: string, enabled: boolean): Promise<void> {
  await prisma.accountSettings.upsert({
    where: { userId },
    create: { userId, memoryEnabled: enabled },
    update: { memoryEnabled: enabled },
  });
}

async function characterIdFor(slug: string): Promise<string> {
  const c = await prisma.character.findUnique({ where: { slug }, select: { id: true } });
  if (!c) throw new ApiError('CHARACTER_NOT_FOUND', 'Character not found.', 404);
  return c.id;
}

/** Long-term memories for a user+character (only the owner's rows). */
export async function getLongTermMemories(userId: string, characterId: string): Promise<MemoryEntry[]> {
  return prisma.conversationMemory.findMany({
    where: { userId, characterId, scope: 'long_term', approved: true },
    orderBy: { createdAt: 'desc' },
    take: MAX_MEMORIES_PER_CHARACTER,
  });
}

/** Memory lines for a prompt. Empty when the user has memory switched off. */
export async function getMemoryLines(userId: string, characterId: string): Promise<string[]> {
  if (!(await isMemoryEnabled(userId))) return [];
  return (await getLongTermMemories(userId, characterId)).map((m) => m.value);
}

// Kept for backwards compatibility with earlier callers.
export async function getMemoryContext(userId: string, characterId: string): Promise<string> {
  return (await getMemoryLines(userId, characterId)).join('\n');
}

export async function listMemories(userId: string, characterSlug?: string) {
  const where = characterSlug
    ? { userId, scope: 'long_term', character: { slug: characterSlug } }
    : { userId, scope: 'long_term' };
  const rows = await prisma.conversationMemory.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    include: { character: { select: { slug: true, displayName: true } } },
  });
  return rows.map((m) => ({
    id: m.id,
    value: m.value,
    characterSlug: m.character.slug,
    characterName: m.character.displayName,
    createdAt: m.createdAt.toISOString(),
  }));
}

export async function addMemory(userId: string, characterSlug: string, rawValue: string, source: 'user_form' | 'chat_command') {
  if (!(await isMemoryEnabled(userId))) {
    throw new ApiError('MEMORY_DISABLED', 'Memory is switched off. Turn it on in your memory settings first.', 409);
  }
  const value = rawValue.trim().replace(/\s+/g, ' ');
  if (value.length < 2) throw new ApiError('VALIDATION_ERROR', 'Memory text is too short.', 422);
  if (value.length > MAX_MEMORY_LENGTH) {
    throw new ApiError('VALIDATION_ERROR', `Memory text must be ${MAX_MEMORY_LENGTH} characters or fewer.`, 422);
  }
  const rejected = screenMemoryText(value);
  if (rejected) {
    await logModeration({ userId, surface: 'memory', direction: 'input', category: 'sensitive_memory', action: 'blocked' });
    throw new ApiError('MEMORY_REJECTED', rejected, 422);
  }
  const characterId = await characterIdFor(characterSlug);
  const count = await prisma.conversationMemory.count({ where: { userId, characterId, scope: 'long_term' } });
  if (count >= MAX_MEMORIES_PER_CHARACTER) {
    throw new ApiError('MEMORY_REJECTED', `Memory is full (${MAX_MEMORIES_PER_CHARACTER} entries). Delete one first.`, 409);
  }
  const row = await prisma.conversationMemory.create({
    data: { userId, characterId, scope: 'long_term', key: source, value, approved: true },
  });
  return { id: row.id, value: row.value, createdAt: row.createdAt.toISOString() };
}

export async function deleteMemory(userId: string, id: string): Promise<boolean> {
  const res = await prisma.conversationMemory.deleteMany({ where: { id, userId } });
  return res.count > 0;
}

export async function deleteAllMemories(userId: string, characterSlug?: string): Promise<number> {
  const res = await prisma.conversationMemory.deleteMany({
    where: characterSlug ? { userId, character: { slug: characterSlug } } : { userId },
  });
  return res.count;
}

export type MemoryCommand = { type: 'remember'; value: string } | { type: 'forget_all' };

/** Detects explicit memory commands in a chat message. Nothing is ever remembered implicitly. */
export function parseMemoryCommand(message: string): MemoryCommand | null {
  const m = message.trim();
  if (/^(please\s+)?(forget|delete|erase)\s+(everything|all)(\s+(about me|you know( about me)?|you remember))?[.!]?$/i.test(m)) {
    return { type: 'forget_all' };
  }
  const r = m.match(/^(?:please\s+)?remember\s+(?:that\s+)?(.{2,})$/i);
  if (r) return { type: 'remember', value: r[1] };
  return null;
}

// Update the summary field of a conversation
export async function updateConversationSummary(conversationId: string, summary: string): Promise<void> {
  await prisma.conversation.update({ where: { id: conversationId }, data: { summary } });
}
