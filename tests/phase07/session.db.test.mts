// Session / usage / security tests against a REAL PostgreSQL.
// The provider HTTP call is MOCKED (we have no Simli credentials); everything else is real code + real DB.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';

process.env.SIMLI_API_KEY = 'test-key-not-real';
process.env.AVATAR_HEARTBEAT_TIMEOUT_SECONDS = '45';

const H = await import('./helpers.mts');
const { prisma } = H;
const S = await import('../../src/services/avatar/session');
const { resolveAvatarProfile } = await import('../../src/services/avatar/avatars');
const { checkRateLimit, enforceRateLimit, _resetRateLimits } = await import('../../src/lib/rate-limit');
const { ApiError } = await import('../../src/lib/api-error');

const SLUG = 'cute-kitty';
const SLUG2 = 'date-mate';
const T0 = new Date();
const at = (sec: number) => new Date(T0.getTime() + sec * 1000);

let m: ReturnType<typeof H.mockFetch>;

before(async () => {
  await H.resetDb();
  m = H.mockFetch(() => H.tokenOk());
  await H.setAvatarConfig(SLUG, { provider: 'simli', avatarId: 'face-A', active: true });
  await H.setAvatarConfig(SLUG2, { provider: 'simli', avatarId: 'face-B', active: true });
});
after(async () => {
  m.restore();
  await prisma.$disconnect();
});

async function code(p: Promise<unknown>): Promise<string> {
  try {
    await p;
    return 'NO_ERROR';
  } catch (e) {
    return e instanceof ApiError ? e.code : `OTHER:${(e as Error).message}`;
  }
}

test('GATING: unregistered / inactive avatar is refused', async () => {
  const u = await H.makeUser('ADMIN');
  assert.equal(await code(S.startAvatarSession(u.id, 'girlfriend', { now: T0 })), 'AVATAR_NOT_CONFIGURED');
  await H.setAvatarConfig('girlfriend', { provider: 'simli', avatarId: 'face-G', active: false });
  assert.equal(await code(S.startAvatarSession(u.id, 'girlfriend', { now: T0 })), 'AVATAR_INACTIVE');
  assert.equal(await code(S.startAvatarSession(u.id, 'no-such-slug', { now: T0 })), 'CHARACTER_NOT_FOUND');
});

test('GATING: provider key missing -> PROVIDER_NOT_CONFIGURED (no session row created)', async () => {
  const u = await H.makeUser('ADMIN');
  const key = process.env.SIMLI_API_KEY;
  delete process.env.SIMLI_API_KEY;
  try {
    assert.equal(await code(S.startAvatarSession(u.id, SLUG, { now: T0 })), 'PROVIDER_NOT_CONFIGURED');
  } finally {
    process.env.SIMLI_API_KEY = key;
  }
  assert.equal(await prisma.avatarSession.count({ where: { userId: u.id } }), 0);
});

test('GATING: unimplemented provider assigned to a character is refused', async () => {
  const u = await H.makeUser('ADMIN');
  await H.setAvatarConfig('girlfriend', { provider: 'heygen', avatarId: 'x', active: true });
  assert.equal(await code(S.startAvatarSession(u.id, 'girlfriend', { now: T0 })), 'PROVIDER_NOT_IMPLEMENTED');
});

test('ALLOWANCE: unapproved plans grant nothing; admin may test', async () => {
  const u = await H.makeUser('USER');
  const a = await S.getAllowance(u.id, T0);
  assert.equal(a.allowed, false);
  assert.equal(a.code, 'PLANS_NOT_APPROVED');
  assert.equal(await code(S.startAvatarSession(u.id, SLUG, { now: T0 })), 'PLANS_NOT_APPROVED');
  const admin = await H.makeUser('ADMIN');
  assert.equal((await S.getAllowance(admin.id, T0)).allowed, true);
});

test('PLANS: proposed packages exist as UNAPPROVED, INACTIVE data with no price column', async () => {
  const { ensureProposedPlans, PROPOSED_PLANS } = await import('../../src/services/avatar/plans');
  await ensureProposedPlans();
  const rows = await prisma.videoPlanSetting.findMany();
  assert.equal(rows.length, 7);
  assert.deepEqual(
    PROPOSED_PLANS.map((p) => p.allowanceMinutes),
    [5, 300, 450, 900, 1800, 3600, 7200]
  );
  for (const r of rows) {
    assert.equal(r.approved, false);
    assert.equal(r.active, false);
    assert.ok(!('price' in r) && !('priceCents' in r));
  }
});

test('SESSION: start mints token with maxSessionLength = remaining allowance; token returned, key never', async () => {
  await H.approvePlan('trial_5min');
  const u = await H.makeUser('USER');
  m.calls.length = 0;
  const s = await S.startAvatarSession(u.id, SLUG, { now: T0 });
  assert.equal(s.sessionToken, 'MOCK_TOKEN');
  assert.equal(s.remainingSeconds, 300);
  assert.equal(JSON.parse(String(m.calls[0].init.body)).maxSessionLength, 300);
  assert.ok(!JSON.stringify(s).includes('test-key-not-real'));
  assert.equal(new Date(s.expiresAt).getTime(), at(300).getTime());
  const row = await prisma.avatarSession.findUniqueOrThrow({ where: { id: s.sessionId } });
  assert.equal(row.status, 'active');
  await S.endAvatarSession(u.id, s.sessionId, 'user', at(1));
});

test('CONCURRENCY: sequential second start is refused; racing starts yield exactly one session', async () => {
  const u = await H.makeUser('USER');
  const first = await S.startAvatarSession(u.id, SLUG, { now: T0 });
  assert.equal(await code(S.startAvatarSession(u.id, SLUG2, { now: T0 })), 'SESSION_ALREADY_ACTIVE');
  assert.equal(await code(S.startAvatarSession(u.id, SLUG, { now: T0 })), 'SESSION_ALREADY_ACTIVE');
  await S.endAvatarSession(u.id, first.sessionId, 'user', at(1));

  const racer = await H.makeUser('USER');
  const results = await Promise.allSettled([
    S.startAvatarSession(racer.id, SLUG, { now: T0 }),
    S.startAvatarSession(racer.id, SLUG, { now: T0 }),
    S.startAvatarSession(racer.id, SLUG2, { now: T0 }),
    S.startAvatarSession(racer.id, SLUG, { now: T0 }),
  ]);
  const ok = results.filter((r) => r.status === 'fulfilled').length;
  assert.equal(ok, 1, `exactly one of 4 racing starts may succeed, got ${ok}`);
  for (const r of results) {
    if (r.status === 'rejected') assert.equal((r.reason as { code?: string }).code, 'SESSION_ALREADY_ACTIVE');
  }
  assert.equal(await prisma.avatarSession.count({ where: { userId: racer.id, status: 'active' } }), 1);
});

test('DB CONSTRAINT: raw insert of a 2nd active session for a user is rejected by Postgres', async () => {
  const u = await H.makeUser('USER');
  const ch = await prisma.character.findUniqueOrThrow({ where: { slug: SLUG } });
  const mk = () =>
    prisma.avatarSession.create({
      data: { userId: u.id, characterId: ch.id, provider: 'simli', status: 'active', expiresAt: at(100) },
    });
  await mk();
  await assert.rejects(mk);
});

test('RESUME: same active session can re-issue credentials; other ids and ended sessions cannot', async () => {
  const u = await H.makeUser('USER');
  const a = await S.startAvatarSession(u.id, SLUG, { now: T0 });
  const r = await S.startAvatarSession(u.id, SLUG, { now: at(5), resumeSessionId: a.sessionId });
  assert.equal(r.resumed, true);
  assert.equal(r.sessionId, a.sessionId);
  assert.equal(await prisma.avatarSession.count({ where: { userId: u.id } }), 1);
  assert.equal(
    await code(S.startAvatarSession(u.id, SLUG, { now: at(5), resumeSessionId: '00000000-0000-4000-8000-000000000000' })),
    'SESSION_ALREADY_ACTIVE'
  );
  await S.endAvatarSession(u.id, a.sessionId, 'user', at(6));
  assert.equal(
    await code(S.startAvatarSession(u.id, SLUG, { now: at(7), resumeSessionId: a.sessionId })),
    'SESSION_EXPIRED'
  );
});

test('REPLACE: replaceExisting ends the old session (billed) and starts the new one', async () => {
  const u = await H.makeUser('USER');
  const a = await S.startAvatarSession(u.id, SLUG, { now: T0 });
  const b = await S.startAvatarSession(u.id, SLUG2, { now: at(30), replaceExisting: true });
  assert.notEqual(a.sessionId, b.sessionId);
  const old = await prisma.avatarSession.findUniqueOrThrow({ where: { id: a.sessionId } });
  assert.equal(old.status, 'completed');
  assert.equal(old.endReason, 'replaced');
  assert.equal(old.billedSeconds, 30);
  assert.equal(await prisma.avatarSession.count({ where: { userId: u.id, status: 'active' } }), 1);
});

test('ISOLATION: another user cannot heartbeat, end, or take turns on my session', async () => {
  const owner = await H.makeUser('USER');
  const intruder = await H.makeUser('USER');
  const s = await S.startAvatarSession(owner.id, SLUG, { now: T0 });
  assert.equal(await code(S.heartbeat(intruder.id, s.sessionId, at(5))), 'SESSION_NOT_FOUND');
  assert.equal(await code(S.endAvatarSession(intruder.id, s.sessionId, 'user', at(5))), 'SESSION_NOT_FOUND');
  assert.equal(await code(S.assertSessionForTurn(intruder.id, s.sessionId, at(5))), 'SESSION_NOT_FOUND');
  const still = await prisma.avatarSession.findUniqueOrThrow({ where: { id: s.sessionId } });
  assert.equal(still.status, 'active', 'intruder must not have changed the session');
  const turn = await S.assertSessionForTurn(owner.id, s.sessionId, at(5));
  assert.equal(turn.characterSlug, SLUG, 'turn character comes from the server-side session');
});

test('HEARTBEAT: extends liveness, reports server-computed remaining time', async () => {
  const u = await H.makeUser('USER');
  const s = await S.startAvatarSession(u.id, SLUG, { now: T0 });
  const hb = await S.heartbeat(u.id, s.sessionId, at(100));
  assert.equal(hb.remainingSeconds, 200);
  const row = await prisma.avatarSession.findUniqueOrThrow({ where: { id: s.sessionId } });
  assert.equal(row.lastHeartbeatAt.getTime(), at(100).getTime());
});

test('EXPIRY: heartbeat past expiresAt closes the session as max_duration, billed to the cap', async () => {
  const u = await H.makeUser('USER');
  const s = await S.startAvatarSession(u.id, SLUG, { now: T0 });
  assert.equal(await code(S.heartbeat(u.id, s.sessionId, at(400))), 'SESSION_EXPIRED');
  const row = await prisma.avatarSession.findUniqueOrThrow({ where: { id: s.sessionId } });
  assert.equal(row.status, 'expired');
  assert.equal(row.endReason, 'max_duration');
  assert.equal(row.billedSeconds, 300);
  assert.equal(await code(S.assertSessionForTurn(u.id, s.sessionId, at(401))), 'SESSION_EXPIRED');
});

test('ABANDONED: no heartbeat -> reaped and billed ONLY up to the last heartbeat', async () => {
  const u = await H.makeUser('USER');
  const s = await S.startAvatarSession(u.id, SLUG, { now: T0 });
  await S.heartbeat(u.id, s.sessionId, at(100));
  const closed = await S.reapStale(at(250), u.id);
  assert.equal(closed, 1);
  const row = await prisma.avatarSession.findUniqueOrThrow({ where: { id: s.sessionId } });
  assert.equal(row.endReason, 'heartbeat_timeout');
  assert.equal(row.billedSeconds, 100, 'billed to last heartbeat, not to reap time');
  const usage = await prisma.usageRecord.findMany({ where: { userId: u.id, type: 'video_minute' } });
  assert.equal(usage.length, 1);
  assert.equal(usage[0].quantity, 2);
  assert.equal(await S.reapStale(at(260), u.id), 0, 'reap is idempotent');
});

test('ABANDONED: a session that never heartbeats bills zero seconds and writes no usage record', async () => {
  const u = await H.makeUser('USER');
  const s = await S.startAvatarSession(u.id, SLUG, { now: T0 });
  await S.reapStale(at(120), u.id);
  const row = await prisma.avatarSession.findUniqueOrThrow({ where: { id: s.sessionId } });
  assert.equal(row.billedSeconds, 0);
  assert.equal(await prisma.usageRecord.count({ where: { userId: u.id } }), 0);
});

test('ABANDONED: starting a new session reaps the user\'s stale one first (no lockout)', async () => {
  const u = await H.makeUser('USER');
  await S.startAvatarSession(u.id, SLUG, { now: T0 });
  const s2 = await S.startAvatarSession(u.id, SLUG2, { now: at(200) });
  assert.ok(s2.sessionId);
  assert.equal(await prisma.avatarSession.count({ where: { userId: u.id, status: 'active' } }), 1);
});

test('USAGE: billing is server-computed; end is idempotent; concurrent ends write ONE record', async () => {
  const u = await H.makeUser('USER');
  const s = await S.startAvatarSession(u.id, SLUG, { now: T0 });
  await S.heartbeat(u.id, s.sessionId, at(60));
  const results = await Promise.all([
    S.endAvatarSession(u.id, s.sessionId, 'user', at(125)),
    S.endAvatarSession(u.id, s.sessionId, 'user', at(125)),
    S.endAvatarSession(u.id, s.sessionId, 'user', at(125)),
  ]);
  assert.equal(results.filter((r) => !r.alreadyEnded).length, 1);
  const row = await prisma.avatarSession.findUniqueOrThrow({ where: { id: s.sessionId } });
  assert.equal(row.billedSeconds, 125);
  const usage = await prisma.usageRecord.findMany({ where: { userId: u.id, type: 'video_minute' } });
  assert.equal(usage.length, 1);
  assert.equal(usage[0].quantity, 3);
  // endAvatarSession has no duration parameter: a client cannot influence billed time.
  assert.equal(S.endAvatarSession.length <= 4, true);
});

test('USAGE: a closed session can never be resurrected by a late heartbeat', async () => {
  const u = await H.makeUser('USER');
  const s = await S.startAvatarSession(u.id, SLUG, { now: T0 });
  await S.endAvatarSession(u.id, s.sessionId, 'user', at(10));
  assert.equal(await code(S.heartbeat(u.id, s.sessionId, at(11))), 'SESSION_EXPIRED');
  const row = await prisma.avatarSession.findUniqueOrThrow({ where: { id: s.sessionId } });
  assert.equal(row.status, 'completed');
});

test('ALLOWANCE: one-time 5-minute trial is lifetime, counts live elapsed, and exhausts', async () => {
  const u = await H.makeUser('USER');
  const a = await S.startAvatarSession(u.id, SLUG, { now: T0 });
  const live = await S.getAllowance(u.id, at(100));
  assert.equal(live.usedSeconds, 100, 'active session counts live elapsed time');
  assert.equal(live.remainingSeconds, 200);
  await S.endAvatarSession(u.id, a.sessionId, 'user', at(100));

  const b = await S.startAvatarSession(u.id, SLUG, { now: at(1000) });
  assert.equal(b.remainingSeconds, 200, 'second session limited to what is left of the trial');
  await S.endAvatarSession(u.id, b.sessionId, 'user', at(1200));

  const after = await S.getAllowance(u.id, at(2000));
  assert.equal(after.allowed, false);
  assert.equal(after.code, 'ALLOWANCE_EXHAUSTED');
  assert.equal(await code(S.startAvatarSession(u.id, SLUG, { now: at(2000) })), 'ALLOWANCE_EXHAUSTED');
});

test('ALLOWANCE: heartbeat closes the session when the allowance is exhausted mid-session', async () => {
  const u = await H.makeUser('USER');
  const s = await S.startAvatarSession(u.id, SLUG, { now: T0 });
  // Admin lowers the trial to 1 minute while the session is running.
  await prisma.videoPlanSetting.update({ where: { planKey: 'trial_5min' }, data: { allowanceMinutes: 1 } });
  try {
    assert.equal(await code(S.heartbeat(u.id, s.sessionId, at(100))), 'SESSION_EXPIRED');
  } finally {
    await prisma.videoPlanSetting.update({ where: { planKey: 'trial_5min' }, data: { allowanceMinutes: 5 } });
  }
  const row = await prisma.avatarSession.findUniqueOrThrow({ where: { id: s.sessionId } });
  assert.equal(row.endReason, 'allowance_exhausted');
  assert.equal(row.billedSeconds, 100);
});

test('ALLOWANCE: sessions under the 10s minimum are refused', async () => {
  const u = await H.makeUser('USER');
  const ch = await prisma.character.findUniqueOrThrow({ where: { slug: SLUG } });
  await prisma.avatarSession.create({
    data: { userId: u.id, characterId: ch.id, provider: 'simli', status: 'completed', billedSeconds: 295, expiresAt: at(0), startedAt: at(-1000), endedAt: at(-700) },
  });
  assert.equal(await code(S.startAvatarSession(u.id, SLUG, { now: T0 })), 'ALLOWANCE_EXHAUSTED');
});

test('ALLOWANCE: monthly plan only counts the current UTC month; unapproved assigned plan grants nothing', async () => {
  await H.approvePlan('monthly_5h', 1); // 1 minute so the test is easy to exhaust
  await prisma.videoPlanSetting.update({ where: { planKey: 'trial_5min' }, data: { active: false } });
  const u = await H.makeUser('USER');
  await prisma.subscription.create({ data: { userId: u.id, tier: 'BASIC', status: 'ACTIVE', planKey: 'monthly_5h' } });
  const ch = await prisma.character.findUniqueOrThrow({ where: { slug: SLUG } });
  const now = new Date(Date.UTC(2026, 5, 15, 12, 0, 0));
  // 1h used LAST month must not count.
  await prisma.avatarSession.create({
    data: { userId: u.id, characterId: ch.id, provider: 'simli', status: 'completed', billedSeconds: 3600, startedAt: new Date(Date.UTC(2026, 4, 20)), expiresAt: new Date(Date.UTC(2026, 4, 21)), endedAt: new Date(Date.UTC(2026, 4, 20, 1)) },
  });
  let a = await S.getAllowance(u.id, now);
  assert.equal(a.allowed, true);
  assert.equal(a.basis, 'monthly_5h');
  assert.equal(a.remainingSeconds, 60);
  // 60s used THIS month exhausts it.
  await prisma.avatarSession.create({
    data: { userId: u.id, characterId: ch.id, provider: 'simli', status: 'completed', billedSeconds: 60, startedAt: new Date(Date.UTC(2026, 5, 2)), expiresAt: new Date(Date.UTC(2026, 5, 3)), endedAt: new Date(Date.UTC(2026, 5, 2, 1)) },
  });
  a = await S.getAllowance(u.id, now);
  assert.equal(a.allowed, false);
  assert.equal(a.code, 'ALLOWANCE_EXHAUSTED');

  // Plan assigned but UNAPPROVED -> grants nothing (no approved trial either now).
  await prisma.subscription.update({ where: { userId: u.id }, data: { planKey: 'monthly_7_5h' } });
  a = await S.getAllowance(u.id, now);
  assert.equal(a.allowed, false);
  assert.equal(a.code, 'PLANS_NOT_APPROVED');

  await prisma.videoPlanSetting.update({ where: { planKey: 'trial_5min' }, data: { active: true } });
});

test('CONFIG MERGE: admin override is applied; unknown provider names are ignored', async () => {
  await H.setAvatarConfig('cali-girl', { provider: 'not-a-provider', avatarId: ' abc ', active: true });
  const p = await resolveAvatarProfile('cali-girl');
  assert.equal(p?.provider, 'simli');
  assert.equal(p?.avatarId, 'abc');
  assert.equal(p?.active, true);
});

test('USAGE REPORT: per-character totals; cost estimate hidden unless an admin-supplied rate exists', async () => {
  delete process.env.AVATAR_COST_PER_MINUTE_USD;
  assert.equal(S.estimateCostUsd(600), null);
  process.env.AVATAR_COST_PER_MINUTE_USD = '0.5';
  assert.equal(S.estimateCostUsd(600), 5);
  delete process.env.AVATAR_COST_PER_MINUTE_USD;
  const summary = await S.getUsageSummary();
  assert.ok(Array.isArray(summary.perCharacter));
});

test('PROVIDER FAILURE: provider rejecting the request surfaces PROVIDER_ERROR, logs an event, creates no session', async () => {
  const u = await H.makeUser('ADMIN');
  await H.setAvatarConfig('office-girl', { provider: 'simli', avatarId: 'face-O', active: true });
  const bad = H.mockFetch(() => new Response('denied', { status: 401 }));
  try {
    assert.equal(await code(S.startAvatarSession(u.id, 'office-girl', { now: T0 })), 'PROVIDER_ERROR');
  } finally {
    bad.restore();
    m = H.mockFetch(() => H.tokenOk());
  }
  assert.equal(await prisma.avatarSession.count({ where: { userId: u.id } }), 0);
  const ev = await prisma.avatarProviderEvent.findFirst({ where: { kind: 'session_error' } });
  assert.ok(ev && ev.ok === false && ev.code === 'PROVIDER_ERROR');
});

test('RATE LIMIT: blocks after the limit, resets after the window, keys are independent', () => {
  _resetRateLimits();
  const t = 1_000_000;
  for (let i = 0; i < 6; i++) assert.equal(checkRateLimit('k', 6, 60_000, t).ok, true);
  const blocked = checkRateLimit('k', 6, 60_000, t + 1000);
  assert.equal(blocked.ok, false);
  assert.ok(blocked.retryAfterSec > 0);
  assert.equal(checkRateLimit('other', 6, 60_000, t + 1000).ok, true);
  assert.equal(checkRateLimit('k', 6, 60_000, t + 61_000).ok, true);
  _resetRateLimits();
  for (let i = 0; i < 2; i++) enforceRateLimit('e', 2, 60_000);
  assert.throws(() => enforceRateLimit('e', 2, 60_000), (e: unknown) => e instanceof ApiError && e.code === 'RATE_LIMITED' && e.status === 429);
});
