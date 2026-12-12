// Shared test helpers. REAL database (throwaway embedded PostgreSQL), no mocks of our own code.
import { prisma } from '../../src/lib/db';
import { OFFICIAL_CHARACTERS } from '../../src/config/characters';

export { prisma };

export async function resetDb() {
  await prisma.$executeRawUnsafe(
    `TRUNCATE TABLE avatar_action_logs, avatar_action_settings, avatar_sessions, avatar_provider_events, video_plan_settings, usage_records, subscriptions, conversation_messages, conversations, conversation_memories, moderation_events, character_personalities, characters, sessions, users RESTART IDENTITY CASCADE`
  );
  for (const c of OFFICIAL_CHARACTERS) {
    await prisma.character.create({
      data: {
        slug: c.slug,
        displayName: c.displayName,
        description: c.description,
        referenceImage: c.referenceImage,
        isOfficial: true,
        order: c.order,
      },
    });
  }
}

let n = 0;
export async function makeUser(role: 'USER' | 'ADMIN' = 'USER') {
  n += 1;
  return prisma.user.create({
    data: { email: `t${Date.now()}_${n}@example.test`, passwordHash: 'x', role, displayName: `T${n}`, emailVerified: true, ageVerifiedAt: new Date(), ageVerificationMethod: 'self_declared' },
  });
}

export async function setAvatarConfig(slug: string, cfg: { provider?: string; avatarId?: string; active?: boolean }) {
  const ch = await prisma.character.findUniqueOrThrow({ where: { slug } });
  const ai = (ch.aiConfig as Record<string, unknown> | null) ?? {};
  await prisma.character.update({ where: { slug }, data: { aiConfig: { ...ai, avatarConfig: cfg } } });
}

export async function approvePlan(planKey: string, minutes?: number) {
  const { ensureProposedPlans } = await import('../../src/services/avatar/plans');
  await ensureProposedPlans();
  await prisma.videoPlanSetting.update({
    where: { planKey },
    data: { approved: true, active: true, ...(minutes ? { allowanceMinutes: minutes } : {}) },
  });
}

/** Replace global fetch for MOCKED provider tests. Returns recorded calls and a restore fn. */
export function mockFetch(handler: (url: string, init: RequestInit) => Response | Promise<Response>) {
  const calls: { url: string; init: RequestInit }[] = [];
  const original = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({ url, init: init ?? {} });
    return handler(url, init ?? {});
  }) as typeof fetch;
  return { calls, restore: () => (globalThis.fetch = original) };
}

export const tokenOk = () =>
  new Response(JSON.stringify({ session_token: 'MOCK_TOKEN', warnings: [] }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
