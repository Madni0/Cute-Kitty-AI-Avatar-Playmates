// =============================================================
// src/services/avatar/session.ts
// Avatar session lifecycle with SERVER-SIDE accounting.
//
// Rules:
//  * Billable time comes from server timestamps only
//    (startedAt .. endedAt, capped by expiresAt, and by lastHeartbeatAt for abandoned sessions).
//    Client-reported durations are never read.
//  * One active session per user (DB partial unique index + app check).
//  * Abandoned sessions (no heartbeat) are closed by reapStale() and billed
//    only up to their last heartbeat.
//  * The provider credential is minted with maxSessionLength = remaining allowance.
// =============================================================

import { prisma } from '@/lib/db';
import { ApiError } from '@/lib/api-error';
import { getProvider, AvatarProviderError } from './providers';
import type { AvatarProviderAdapter } from './providers';
import { resolveAvatarProfile } from './avatars';
import { describeActionSupport, parseInteractionState } from './actions/executor';
import { loadIsDisabled } from './actions/settings';
import { supportedModesFor } from './actions/modes';
import { resolvePersonality } from '@/services/ai/personality-store';
import type {
  AllowanceResult,
  AvatarSessionStartResponse,
  HeartbeatResponse,
  SessionEndReason,
} from './types';

// ---------- configuration (read at call time so tests can override env) ----------

function num(v: string | undefined, d: number): number {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : d;
}

export function sessionConfig() {
  return {
    heartbeatIntervalSec: num(process.env.AVATAR_HEARTBEAT_INTERVAL_SECONDS, 15),
    heartbeatTimeoutSec: num(process.env.AVATAR_HEARTBEAT_TIMEOUT_SECONDS, 45),
    maxSessionSec: num(process.env.AVATAR_MAX_SESSION_SECONDS, 3600),
    maxIdleSec: num(process.env.AVATAR_MAX_IDLE_SECONDS, 120),
    minSessionSec: 10,
  };
}

export function monthStartUTC(now: Date): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}

function secondsBetween(a: Date, b: Date): number {
  return Math.max(0, Math.floor((b.getTime() - a.getTime()) / 1000));
}

// ---------- allowance ----------

export async function getAllowance(userId: string, now: Date = new Date()): Promise<AllowanceResult> {
  const cfg = sessionConfig();
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
  if (!user) throw new ApiError('VALIDATION_ERROR', 'User not found.', 404);

  // Administrators can test the pipeline without a plan. Their usage is still recorded.
  if (user.role === 'ADMIN') {
    return {
      allowed: true,
      basis: 'admin',
      allowanceSeconds: cfg.maxSessionSec,
      usedSeconds: 0,
      remainingSeconds: cfg.maxSessionSec,
    };
  }

  const [sub, plans] = await Promise.all([
    prisma.subscription.findUnique({ where: { userId } }),
    prisma.videoPlanSetting.findMany({ where: { approved: true, active: true } }),
  ]);

  // Only APPROVED + ACTIVE plan rows are ever enforced. Unapproved values grant nothing.
  let plan =
    sub && sub.status === 'ACTIVE' && sub.planKey
      ? plans.find((p) => p.planKey === sub.planKey && p.kind === 'monthly')
      : undefined;
  if (!plan) plan = plans.find((p) => p.kind === 'trial_once');

  if (!plan) {
    return {
      allowed: false,
      basis: 'none',
      allowanceSeconds: 0,
      usedSeconds: 0,
      remainingSeconds: 0,
      code: 'PLANS_NOT_APPROVED',
      reason: 'Video chat plans have not been approved or activated yet.',
    };
  }

  const since = plan.kind === 'monthly' ? monthStartUTC(now) : new Date(0);
  const sessions = await prisma.avatarSession.findMany({
    where: { userId, startedAt: { gte: since } },
    select: { status: true, billedSeconds: true, startedAt: true, expiresAt: true },
  });

  // Active sessions count their live elapsed time so a concurrent session can never double-spend.
  const usedSeconds = sessions.reduce((sum, s) => {
    if (s.status === 'active') {
      const end = now < s.expiresAt ? now : s.expiresAt;
      return sum + secondsBetween(s.startedAt, end);
    }
    return sum + s.billedSeconds;
  }, 0);

  const allowanceSeconds = plan.allowanceMinutes * 60;
  const remainingSeconds = Math.max(0, allowanceSeconds - usedSeconds);

  if (remainingSeconds <= 0) {
    return {
      allowed: false,
      basis: plan.planKey,
      planLabel: plan.label,
      allowanceSeconds,
      usedSeconds,
      remainingSeconds: 0,
      code: 'ALLOWANCE_EXHAUSTED',
      reason: `Video chat allowance used (${plan.label}).`,
    };
  }

  return {
    allowed: true,
    basis: plan.planKey,
    planLabel: plan.label,
    allowanceSeconds,
    usedSeconds,
    remainingSeconds,
  };
}

// ---------- closing & reaping ----------

/** Idempotent. Only the caller that flips active -> closed writes billing. */
export async function closeSession(
  sessionId: string,
  reason: SessionEndReason,
  now: Date = new Date()
): Promise<{ billedSeconds: number } | null> {
  const s = await prisma.avatarSession.findUnique({ where: { id: sessionId } });
  if (!s || s.status !== 'active') return null;

  let endedAt: Date;
  if (reason === 'heartbeat_timeout') endedAt = s.lastHeartbeatAt;
  else if (reason === 'max_duration') endedAt = s.expiresAt;
  else endedAt = now;
  if (endedAt > s.expiresAt) endedAt = s.expiresAt;
  if (endedAt < s.startedAt) endedAt = s.startedAt;

  const billedSeconds = secondsBetween(s.startedAt, endedAt);
  const status =
    reason === 'user' || reason === 'replaced' ? 'completed' : reason === 'error' ? 'failed' : 'expired';

  const won = await prisma.$transaction(async (tx) => {
    const r = await tx.avatarSession.updateMany({
      where: { id: sessionId, status: 'active' },
      data: { status, endReason: reason, endedAt, billedSeconds },
    });
    if (r.count !== 1) return false;
    if (billedSeconds > 0) {
      await tx.usageRecord.create({
        data: {
          userId: s.userId,
          type: 'video_minute',
          quantity: Math.ceil(billedSeconds / 60),
          metadata: { sessionId, characterId: s.characterId, billedSeconds, reason },
        },
      });
    }
    return true;
  });

  return won ? { billedSeconds } : null;
}

/** Close sessions that stopped heartbeating or passed expiresAt. Safe to call often. */
export async function reapStale(now: Date = new Date(), userId?: string): Promise<number> {
  const cfg = sessionConfig();
  const cutoff = new Date(now.getTime() - cfg.heartbeatTimeoutSec * 1000);
  const stale = await prisma.avatarSession.findMany({
    where: {
      status: 'active',
      ...(userId ? { userId } : {}),
      OR: [{ lastHeartbeatAt: { lt: cutoff } }, { expiresAt: { lt: now } }],
    },
    select: { id: true, lastHeartbeatAt: true },
  });

  let closed = 0;
  for (const s of stale) {
    const abandoned = s.lastHeartbeatAt < cutoff;
    const r = await closeSession(s.id, abandoned ? 'heartbeat_timeout' : 'max_duration', now);
    if (r) closed += 1;
  }
  return closed;
}

// ---------- start / resume ----------

/** Current interaction state + what this provider/admin config actually allows (for the UI). */
async function actionSnapshot(adapter: AvatarProviderAdapter, metadata: unknown, characterSlug: string) {
  const isDisabled = await loadIsDisabled();
  const state = parseInteractionState((metadata as Record<string, unknown> | null)?.interaction);
  return {
    interaction: { mode: state.mode, mood: state.mood, paceLevel: state.paceLevel },
    actionSupport: describeActionSupport(adapter.capabilities, (id) => isDisabled(id, adapter.id)),
    supportedModes: supportedModesFor(await resolvePersonality(characterSlug)),
  };
}

function isUniqueViolation(err: unknown): boolean {
  return Boolean(err) && typeof err === 'object' && (err as { code?: string }).code === 'P2002';
}

async function logProviderEvent(provider: string, characterId: string | null, kind: string, ok: boolean, code?: string, message?: string) {
  try {
    await prisma.avatarProviderEvent.create({
      data: { provider, characterId, kind, ok, code, message: message?.slice(0, 500) },
    });
  } catch {
    // Logging must never break the request.
  }
}

export interface StartSessionOptions {
  /** Re-issue credentials for this existing active session (reconnect). */
  resumeSessionId?: string;
  /** End the user's other active session first (e.g. switching character). */
  replaceExisting?: boolean;
  now?: Date;
}

export async function startAvatarSession(
  userId: string,
  characterSlug: string,
  opts: StartSessionOptions = {}
): Promise<AvatarSessionStartResponse> {
  const now = opts.now ?? new Date();
  const cfg = sessionConfig();

  const character = await prisma.character.findUnique({
    where: { slug: characterSlug },
    select: { id: true, slug: true, displayName: true, status: true },
  });
  if (!character) throw new ApiError('CHARACTER_NOT_FOUND', 'Character not found.', 404);
  if (character.status === 'DISABLED') throw new ApiError('CHARACTER_DISABLED', 'This character is currently unavailable.', 403);

  const profile = await resolveAvatarProfile(characterSlug);
  if (!profile) throw new ApiError('CHARACTER_NOT_FOUND', 'Character is not an official avatar character.', 404);

  const adapter = getProvider(profile.provider);
  if (!adapter) throw new ApiError('PROVIDER_NOT_CONFIGURED', 'Unknown avatar provider.', 503);
  if (!adapter.implemented) {
    throw new ApiError('PROVIDER_NOT_IMPLEMENTED', `${adapter.label} integration is not implemented.`, 501);
  }
  if (!adapter.isConfigured()) {
    throw new ApiError(
      'PROVIDER_NOT_CONFIGURED',
      `${adapter.label} is not configured on the server (${adapter.requiredEnv.join(', ')}). Live video is unavailable until credentials are supplied.`,
      503
    );
  }
  if (!profile.avatarId) {
    throw new ApiError('AVATAR_NOT_CONFIGURED', 'No provider avatar is registered for this character yet.', 503);
  }
  if (!profile.active) {
    throw new ApiError('AVATAR_INACTIVE', 'This character avatar is not active.', 403);
  }

  await reapStale(now, userId);

  let existing = await prisma.avatarSession.findFirst({ where: { userId, status: 'active' } });
  let resumed = false;

  if (existing) {
    if (opts.resumeSessionId && existing.id === opts.resumeSessionId && existing.characterId === character.id) {
      resumed = true;
    } else if (opts.replaceExisting) {
      await closeSession(existing.id, 'replaced', now);
      existing = null;
    } else {
      throw new ApiError(
        'SESSION_ALREADY_ACTIVE',
        'You already have an active avatar session.',
        409,
        { sessionId: existing.id }
      );
    }
  } else if (opts.resumeSessionId) {
    throw new ApiError('SESSION_EXPIRED', 'That session is no longer active.', 410);
  }

  const allowance = await getAllowance(userId, now);
  if (!allowance.allowed) {
    throw new ApiError(allowance.code ?? 'ALLOWANCE_EXHAUSTED', allowance.reason ?? 'No video allowance.', 402);
  }

  let maxSessionSeconds = Math.min(allowance.remainingSeconds, cfg.maxSessionSec);
  if (resumed && existing) {
    maxSessionSeconds = Math.min(maxSessionSeconds, secondsBetween(now, existing.expiresAt));
  }
  if (maxSessionSeconds < cfg.minSessionSec) {
    throw new ApiError('ALLOWANCE_EXHAUSTED', 'Not enough video allowance remains to start a session.', 402);
  }

  let creds;
  try {
    creds = await adapter.createSession({
      avatarId: profile.avatarId,
      maxSessionSeconds,
      maxIdleSeconds: cfg.maxIdleSec,
    });
  } catch (err) {
    if (err instanceof AvatarProviderError) {
      await logProviderEvent(adapter.id, character.id, 'session_error', false, err.code, err.message);
      throw new ApiError(err.code === 'PROVIDER_ERROR' ? 'PROVIDER_ERROR' : err.code, err.message, err.httpStatus);
    }
    await logProviderEvent(adapter.id, character.id, 'session_error', false, 'PROVIDER_ERROR', 'Unexpected provider failure');
    throw new ApiError('PROVIDER_ERROR', 'Avatar provider failed to create a session.', 502);
  }

  if (resumed && existing) {
    await prisma.avatarSession.update({ where: { id: existing.id }, data: { lastHeartbeatAt: now } });
    return {
      sessionId: existing.id,
      provider: adapter.id,
      characterSlug,
      characterName: character.displayName,
      sessionToken: creds.sessionToken,
      expiresAt: existing.expiresAt.toISOString(),
      heartbeatIntervalSec: cfg.heartbeatIntervalSec,
      remainingSeconds: maxSessionSeconds,
      resumed: true,
      ...(await actionSnapshot(adapter, existing.metadata, characterSlug)),
    };
  }

  const expiresAt = new Date(now.getTime() + maxSessionSeconds * 1000);
  let created;
  try {
    created = await prisma.avatarSession.create({
      data: {
        userId,
        characterId: character.id,
        provider: adapter.id,
        avatarId: profile.avatarId,
        status: 'active',
        startedAt: now,
        lastHeartbeatAt: now,
        expiresAt,
        metadata: { warnings: creds.warnings },
      },
    });
  } catch (err) {
    // Two simultaneous starts: the DB partial unique index lets exactly one win.
    if (isUniqueViolation(err)) {
      throw new ApiError('SESSION_ALREADY_ACTIVE', 'You already have an active avatar session.', 409);
    }
    throw err;
  }

  return {
    sessionId: created.id,
    provider: adapter.id,
    characterSlug,
    characterName: character.displayName,
    sessionToken: creds.sessionToken,
    expiresAt: expiresAt.toISOString(),
    heartbeatIntervalSec: cfg.heartbeatIntervalSec,
    remainingSeconds: maxSessionSeconds,
    resumed: false,
    ...(await actionSnapshot(adapter, created.metadata, characterSlug)),
  };
}

// ---------- heartbeat / end / turn gate ----------

async function loadOwnedSession(userId: string, sessionId: string) {
  // Ownership is enforced in the query itself: another user's id simply does not exist for you.
  const s = await prisma.avatarSession.findFirst({
    where: { id: sessionId, userId },
    include: { character: { select: { slug: true } } },
  });
  if (!s) throw new ApiError('SESSION_NOT_FOUND', 'Session not found.', 404);
  return s;
}

export async function heartbeat(
  userId: string,
  sessionId: string,
  now: Date = new Date()
): Promise<HeartbeatResponse> {
  const s = await loadOwnedSession(userId, sessionId);
  if (s.status !== 'active') {
    throw new ApiError('SESSION_EXPIRED', 'Session has ended.', 410, { endReason: s.endReason });
  }
  if (now >= s.expiresAt) {
    await closeSession(sessionId, 'max_duration', now);
    throw new ApiError('SESSION_EXPIRED', 'Session reached its maximum duration.', 410, { endReason: 'max_duration' });
  }

  const allowance = await getAllowance(userId, now);
  if (!allowance.allowed) {
    await closeSession(sessionId, 'allowance_exhausted', now);
    throw new ApiError('SESSION_EXPIRED', 'Video allowance used up.', 410, { endReason: 'allowance_exhausted' });
  }

  // Guard the update so a session closed a moment ago is never resurrected.
  const r = await prisma.avatarSession.updateMany({
    where: { id: sessionId, status: 'active' },
    data: { lastHeartbeatAt: now },
  });
  if (r.count !== 1) throw new ApiError('SESSION_EXPIRED', 'Session has ended.', 410);

  return {
    sessionId,
    remainingSeconds: Math.max(0, Math.min(secondsBetween(now, s.expiresAt), allowance.remainingSeconds)),
    expiresAt: s.expiresAt.toISOString(),
  };
}

export async function endAvatarSession(
  userId: string,
  sessionId: string,
  reason: SessionEndReason = 'user',
  now: Date = new Date()
): Promise<{ billedSeconds: number; alreadyEnded: boolean }> {
  const s = await loadOwnedSession(userId, sessionId);
  if (s.status !== 'active') return { billedSeconds: s.billedSeconds, alreadyEnded: true };
  const r = await closeSession(sessionId, reason, now);
  if (!r) {
    const fresh = await prisma.avatarSession.findUnique({ where: { id: sessionId } });
    return { billedSeconds: fresh?.billedSeconds ?? 0, alreadyEnded: true };
  }
  return { billedSeconds: r.billedSeconds, alreadyEnded: false };
}

/**
 * Gate for every conversational turn. The CHARACTER is taken from the server-side session,
 * never from client input, so a client cannot talk to a different character on this session.
 */
export async function assertSessionForTurn(
  userId: string,
  sessionId: string,
  now: Date = new Date()
): Promise<{ characterSlug: string; characterId: string }> {
  const s = await loadOwnedSession(userId, sessionId);
  if (s.status !== 'active' || now >= s.expiresAt) {
    throw new ApiError('SESSION_EXPIRED', 'Session has ended.', 410);
  }
  await prisma.avatarSession.updateMany({
    where: { id: sessionId, status: 'active' },
    data: { lastHeartbeatAt: now },
  });
  return { characterSlug: s.character.slug, characterId: s.characterId };
}

/** Count a completed turn (called only after the turn succeeded). */
export async function recordTurn(sessionId: string): Promise<void> {
  await prisma.avatarSession.updateMany({
    where: { id: sessionId, status: 'active' },
    data: { turnCount: { increment: 1 } },
  });
}

// ---------- reporting ----------

/** Estimated cost uses ONLY an admin-supplied rate (env). No vendor price is assumed. */
export function estimateCostUsd(seconds: number): number | null {
  const rate = Number(process.env.AVATAR_COST_PER_MINUTE_USD);
  if (!Number.isFinite(rate) || rate <= 0) return null;
  return Math.round((seconds / 60) * rate * 10000) / 10000;
}

export async function getUsageSummary(now: Date = new Date()) {
  const since = monthStartUTC(now);
  const [byCharacter, active, characters] = await Promise.all([
    prisma.avatarSession.groupBy({
      by: ['characterId'],
      where: { startedAt: { gte: since } },
      _sum: { billedSeconds: true },
      _count: { id: true },
    }),
    prisma.avatarSession.count({ where: { status: 'active' } }),
    prisma.character.findMany({ select: { id: true, slug: true } }),
  ]);
  return {
    monthStart: since.toISOString(),
    activeSessions: active,
    perCharacter: byCharacter.map((r) => {
      const seconds = r._sum.billedSeconds ?? 0;
      return {
        slug: characters.find((c) => c.id === r.characterId)?.slug ?? 'unknown',
        sessions: r._count.id,
        billedSeconds: seconds,
        estimatedCostUsd: estimateCostUsd(seconds),
      };
    }),
  };
}
