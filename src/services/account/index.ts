// =============================================================
// src/services/account/index.ts
// Phase 09 account operations. Every function takes the authenticated user's id and only ever touches
// rows owned by that id.
// =============================================================

import fs from 'node:fs/promises';
import path from 'node:path';
import { prisma } from '@/lib/db';
import { ApiError } from '@/lib/api-error';
import { hashPassword, verifyPassword } from '@/lib/auth';
import { isEmailConfigured, sendEmail } from '@/services/email';

// ---------- profile ----------

export async function getProfile(userId: string) {
  const u = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      displayName: true,
      avatarUrl: true,
      role: true,
      emailVerified: true,
      ageVerifiedAt: true,
      ageVerificationMethod: true,
      createdAt: true,
      profile: { select: { bio: true, timezone: true, locale: true } },
    },
  });
  return {
    id: u.id,
    email: u.email,
    displayName: u.displayName,
    avatarUrl: u.avatarUrl,
    role: u.role,
    emailVerified: u.emailVerified,
    ageConfirmed: Boolean(u.ageVerifiedAt),
    ageVerificationMethod: u.ageVerificationMethod,
    createdAt: u.createdAt.toISOString(),
    // The account row has no suspension flag; an account that can sign in is active.
    status: 'active' as const,
    bio: u.profile?.bio ?? '',
    timezone: u.profile?.timezone ?? 'UTC',
    locale: u.profile?.locale ?? 'en-US',
  };
}

export async function updateProfile(userId: string, data: { displayName?: string; bio?: string; timezone?: string; locale?: string }) {
  const profile: Record<string, string> = {};
  if (data.bio !== undefined) profile.bio = data.bio.trim();
  if (data.timezone !== undefined) profile.timezone = data.timezone;
  if (data.locale !== undefined) profile.locale = data.locale;
  await prisma.user.update({
    where: { id: userId },
    data: {
      ...(data.displayName !== undefined ? { displayName: data.displayName } : {}),
      ...(Object.keys(profile).length ? { profile: { upsert: { create: profile, update: profile } } } : {}),
    },
  });
  return getProfile(userId);
}

// ---------- password ----------

export async function changePassword(userId: string, currentSessionId: string | null, currentPassword: string, newPassword: string) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { passwordHash: true, email: true } });
  if (!(await verifyPassword(currentPassword, user.passwordHash))) {
    throw new ApiError('PASSWORD_INCORRECT', 'Your current password is incorrect.', 403);
  }
  if (currentPassword === newPassword) throw new ApiError('VALIDATION_ERROR', 'Choose a password different from the current one.', 422);
  await prisma.user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(newPassword) } });
  // Sign out every OTHER session; keep this one.
  const revoked = await prisma.session.deleteMany({ where: { userId, ...(currentSessionId ? { id: { not: currentSessionId } } : {}) } });

  let noticeEmailSent = false;
  if (isEmailConfigured()) {
    try {
      await sendEmail({
        to: user.email,
        subject: 'Your Cute Kitty password was changed',
        text: 'The password for your Cute Kitty account was just changed. If this was not you, reset your password immediately.',
      });
      noticeEmailSent = true;
    } catch {
      noticeEmailSent = false;
    }
  }
  return { otherSessionsRevoked: revoked.count, noticeEmailSent, emailConfigured: isEmailConfigured() };
}

// ---------- profile picture ----------

const AVATAR_DIR = path.join(process.cwd(), 'data', 'avatars');
export const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
const TYPES = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp' } as const;
type Ext = keyof typeof TYPES;

/** Detect the real image type from magic bytes. The client-declared type and file name are ignored. */
export function sniffImage(buf: Uint8Array): Ext | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 && buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a) return 'png';
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  const s = (a: number, b: number) => String.fromCharCode(...buf.slice(a, b));
  if (s(0, 4) === 'RIFF' && s(8, 12) === 'WEBP') return 'webp';
  return null;
}

async function removeAvatarFiles(userId: string) {
  await Promise.all((Object.keys(TYPES) as Ext[]).map((e) => fs.rm(path.join(AVATAR_DIR, `${userId}.${e}`), { force: true })));
}

export async function saveAvatar(userId: string, bytes: Uint8Array) {
  if (bytes.length === 0) throw new ApiError('INVALID_FILE', 'The file is empty.', 422);
  if (bytes.length > MAX_AVATAR_BYTES) throw new ApiError('INVALID_FILE', 'The image must be 2 MB or smaller.', 413);
  const ext = sniffImage(bytes);
  if (!ext) throw new ApiError('INVALID_FILE', 'Only PNG, JPEG or WebP images are accepted.', 415);
  await fs.mkdir(AVATAR_DIR, { recursive: true });
  await removeAvatarFiles(userId);
  await fs.writeFile(path.join(AVATAR_DIR, `${userId}.${ext}`), bytes);
  const avatarUrl = `/api/user/avatar?v=${Date.now()}`;
  await prisma.user.update({ where: { id: userId }, data: { avatarUrl } });
  return { avatarUrl };
}

export async function readAvatar(userId: string): Promise<{ data: Buffer; contentType: string } | null> {
  for (const ext of Object.keys(TYPES) as Ext[]) {
    try {
      return { data: await fs.readFile(path.join(AVATAR_DIR, `${userId}.${ext}`)), contentType: TYPES[ext] };
    } catch {
      /* try next */
    }
  }
  return null;
}

export async function deleteAvatar(userId: string) {
  await removeAvatarFiles(userId);
  await prisma.user.update({ where: { id: userId }, data: { avatarUrl: null } });
}

// ---------- privacy: history, export, deletion ----------

export async function clearConversationHistory(userId: string, characterSlug?: string) {
  const where = { userId, ...(characterSlug ? { character: { slug: characterSlug } } : {}) };
  const ids = (await prisma.conversation.findMany({ where, select: { id: true } })).map((c) => c.id);
  const messages = ids.length ? await prisma.conversationMessage.count({ where: { conversationId: { in: ids } } }) : 0;
  const res = await prisma.conversation.deleteMany({ where: { id: { in: ids }, userId } }); // messages cascade
  return { deletedConversations: res.count, deletedMessages: res.count > 0 ? messages : 0 };
}

export async function buildExport(userId: string) {
  const [user, settings, prefs, charPrefs, favorites, conversations, memories, usage, subscription] = await Promise.all([
    prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { id: true, email: true, displayName: true, role: true, emailVerified: true, birthDate: true, ageVerifiedAt: true, ageVerificationMethod: true, createdAt: true, profile: true },
    }),
    prisma.accountSettings.findUnique({ where: { userId } }),
    prisma.userPreferences.findUnique({ where: { userId } }),
    prisma.userCharacterPreference.findMany({ where: { userId }, include: { character: { select: { slug: true } } } }),
    prisma.userCharacterLibrary.findMany({ where: { userId }, include: { character: { select: { slug: true } } } }),
    prisma.conversation.findMany({
      where: { userId },
      orderBy: { createdAt: 'asc' },
      include: { character: { select: { slug: true } }, messages: { orderBy: { createdAt: 'asc' }, select: { role: true, content: true, createdAt: true } } },
    }),
    prisma.conversationMemory.findMany({ where: { userId }, include: { character: { select: { slug: true } } } }),
    prisma.usageRecord.findMany({ where: { userId }, orderBy: { recordedAt: 'asc' } }),
    prisma.subscription.findUnique({ where: { userId } }),
  ]);
  return {
    exportedAt: new Date().toISOString(),
    notes: 'Contains data stored for your account. Password hashes and session tokens are never included.',
    account: user,
    settings,
    preferences: prefs,
    characterPreferences: charPrefs.map((p) => ({ character: p.character.slug, preferredMode: p.preferredMode, speakingStyle: p.speakingStyle, language: p.language, notes: p.notes, useMemory: p.useMemory })),
    favoriteCharacters: favorites.map((f) => ({ character: f.character.slug, addedAt: f.addedAt })),
    conversations: conversations.map((c) => ({ id: c.id, character: c.character.slug, title: c.title, mode: c.mode, createdAt: c.createdAt, messages: c.messages })),
    memories: memories.map((m) => ({ character: m.character.slug, value: m.value, createdAt: m.createdAt })),
    usageRecords: usage.map((u) => ({ type: u.type, quantity: u.quantity, recordedAt: u.recordedAt })),
    subscription,
  };
}

/** Permanently deletes the account and everything that cascades from it. Requires the password. */
export async function deleteAccount(userId: string, password: string) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { passwordHash: true, role: true } });
  if (!(await verifyPassword(password, user.passwordHash))) throw new ApiError('PASSWORD_INCORRECT', 'Your password is incorrect.', 403);
  if (user.role === 'ADMIN' && (await prisma.user.count({ where: { role: 'ADMIN' } })) <= 1) {
    throw new ApiError('VALIDATION_ERROR', 'The only administrator account cannot be deleted.', 409);
  }
  await prisma.moderationEvent.updateMany({ where: { userId }, data: { userId: null } });
  await prisma.user.delete({ where: { id: userId } });
  await fs.rm(path.join(AVATAR_DIR, `${userId}.png`), { force: true }).catch(() => undefined);
  await removeAvatarFiles(userId).catch(() => undefined);
  const stillThere = await prisma.user.count({ where: { id: userId } });
  return { deleted: stillThere === 0 };
}
