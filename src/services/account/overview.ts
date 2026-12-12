// =============================================================
// src/services/account/overview.ts — dashboard summary + subscription/usage display + notification gating.
// Everything is read from the database. Nothing is estimated or invented: no prices exist anywhere.
// =============================================================

import { prisma } from '@/lib/db';
import { getAllowance } from '@/services/avatar/session';
import { listPlans } from '@/services/avatar/plans';
import { isAIConfigured, getAIConfig } from '@/services/ai';
import { isEmailConfigured } from '@/services/email';
import { listFavorites } from './favorites';

const minutes = (sec: number) => Math.round((sec / 60) * 10) / 10;

export async function getSubscriptionOverview(userId: string) {
  const [sub, allowance, plans] = await Promise.all([
    prisma.subscription.findUnique({ where: { userId } }),
    getAllowance(userId),
    listPlans(),
  ]);
  const hasPaidRecord = Boolean(sub?.stripeSubscriptionId);
  return {
    subscription: sub
      ? {
          tier: sub.tier,
          status: sub.status,
          planKey: sub.planKey,
          periodStart: sub.currentPeriodStart?.toISOString() ?? null,
          renewsOrEndsAt: sub.currentPeriodEnd?.toISOString() ?? null,
          cancelAtPeriodEnd: sub.cancelAtPeriodEnd,
          paidSubscriptionOnRecord: hasPaidRecord,
        }
      : null,
    allowance: {
      allowed: allowance.allowed,
      basis: allowance.basis,
      planLabel: allowance.planLabel ?? null,
      allowanceMinutes: minutes(allowance.allowanceSeconds),
      usedMinutes: minutes(allowance.usedSeconds),
      remainingMinutes: minutes(allowance.remainingSeconds),
      code: allowance.code ?? null,
      reason: allowance.reason ?? null,
    },
    plans: plans.map((p) => ({
      planKey: p.planKey,
      label: p.label,
      kind: p.kind,
      allowanceMinutes: p.allowanceMinutes,
      status: p.approved && p.active ? 'available' : 'pending_configuration',
    })),
    // There is no payment integration in this application, so no payment can have been confirmed.
    billing: { connected: false, note: 'Online payments are not connected. No prices are configured and no payments can be taken.' },
  };
}

export async function getDashboardSummary(userId: string) {
  const [user, favorites, convs, voice, avatar, msgUsage, convCount, voiceAgg, avatarAgg, subOverview] = await Promise.all([
    prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { displayName: true, email: true, avatarUrl: true, createdAt: true, emailVerified: true, ageVerifiedAt: true },
    }),
    listFavorites(userId),
    prisma.conversation.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
      take: 20,
      include: { character: { select: { slug: true, displayName: true } }, _count: { select: { messages: true } } },
    }),
    prisma.voiceSession.findMany({ where: { userId }, orderBy: { startedAt: 'desc' }, take: 10, include: { character: { select: { slug: true, displayName: true } } } }),
    prisma.avatarSession.findMany({ where: { userId }, orderBy: { startedAt: 'desc' }, take: 10, include: { character: { select: { slug: true, displayName: true } } } }),
    prisma.usageRecord.aggregate({ where: { userId, type: 'message' }, _sum: { quantity: true } }),
    prisma.conversation.count({ where: { userId } }),
    prisma.voiceSession.aggregate({ where: { userId }, _count: true, _sum: { durationSeconds: true } }),
    prisma.avatarSession.aggregate({ where: { userId }, _count: true, _sum: { billedSeconds: true } }),
    getSubscriptionOverview(userId),
  ]);

  // Recently accessed characters = most recent text, voice or video activity per character.
  const recent = new Map<string, { slug: string; name: string; image: string; lastAccessed: Date; via: string }>();
  const see = (c: { slug: string; displayName: string }, at: Date, via: string) => {
    const cur = recent.get(c.slug);
    if (!cur || at > cur.lastAccessed) recent.set(c.slug, { slug: c.slug, name: c.displayName, image: `/assets/characters/${c.slug}/profile.jpg`, lastAccessed: at, via });
  };
  convs.forEach((c) => see(c.character, c.updatedAt, 'text chat'));
  voice.forEach((v) => see(v.character, v.startedAt, 'voice'));
  avatar.forEach((a) => see(a.character, a.startedAt, 'video'));

  return {
    user: {
      displayName: user.displayName,
      email: user.email,
      avatarUrl: user.avatarUrl,
      createdAt: user.createdAt.toISOString(),
      emailVerified: user.emailVerified,
      ageConfirmed: Boolean(user.ageVerifiedAt),
    },
    favorites: favorites.slice(0, 6),
    recentCharacters: [...recent.values()]
      .sort((a, b) => b.lastAccessed.getTime() - a.lastAccessed.getTime())
      .slice(0, 6)
      .map((r) => ({ ...r, lastAccessed: r.lastAccessed.toISOString() })),
    recentConversations: convs.slice(0, 5).map((c) => ({
      id: c.id,
      title: c.title ?? `Chat with ${c.character.displayName}`,
      characterSlug: c.character.slug,
      characterName: c.character.displayName,
      updatedAt: c.updatedAt.toISOString(),
      messageCount: c._count.messages,
    })),
    usage: {
      messagesSent: msgUsage._sum.quantity ?? 0,
      conversations: convCount,
      voiceSessions: voiceAgg._count,
      voiceMinutes: minutes(voiceAgg._sum.durationSeconds ?? 0),
      videoSessions: avatarAgg._count,
      videoMinutes: minutes(avatarAgg._sum.billedSeconds ?? 0),
    },
    subscription: { tier: subOverview.subscription?.tier ?? null, status: subOverview.subscription?.status ?? null, allowance: subOverview.allowance },
    services: {
      chatAiConfigured: isAIConfigured(),
      chatProvider: isAIConfigured() ? getAIConfig().provider : null,
      emailConfigured: isEmailConfigured(),
    },
  };
}
