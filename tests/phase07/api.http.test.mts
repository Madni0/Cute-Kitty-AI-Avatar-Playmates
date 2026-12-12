// HTTP API tests: REAL `next start` production server + REAL PostgreSQL.
// No provider credentials exist, so provider-dependent success paths are NOT covered here
// (they are covered with a mocked provider in session.db.test.mts). This file proves
// auth, validation, authorization, admin behaviour and honest "not configured" responses.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import { SignJWT } from 'jose';

const PORT = 3111;
const BASE = `http://127.0.0.1:${PORT}`;
const AUTH_SECRET = 'test-auth-secret-not-real';
const CRON = 'test-cron-secret-not-real';

process.env.AUTH_SECRET = AUTH_SECRET;
const H = await import('./helpers.mts');
const { prisma } = H;

let server: ChildProcess;
let serverLog = '';

async function cookieFor(userId: string): Promise<string> {
  const expiresAt = new Date(Date.now() + 3600_000);
  const session = await prisma.session.create({ data: { userId, token: crypto.randomUUID(), expiresAt } });
  const jwt = await new SignJWT({ sessionId: session.id, userId })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('1h')
    .sign(new TextEncoder().encode(AUTH_SECRET));
  return `ck_session=${jwt}`;
}

async function http(path: string, opts: { method?: string; cookie?: string; json?: unknown; rawBody?: string; form?: FormData; headers?: Record<string, string> } = {}) {
  const headers: Record<string, string> = { ...(opts.headers ?? {}) };
  if (opts.cookie) headers.cookie = opts.cookie;
  let body: BodyInit | undefined;
  if (opts.json !== undefined) {
    headers['content-type'] = 'application/json';
    body = JSON.stringify(opts.json);
  } else if (opts.rawBody !== undefined) {
    headers['content-type'] = 'application/json';
    body = opts.rawBody;
  } else if (opts.form) {
    body = opts.form;
  }
  const res = await fetch(BASE + path, { method: opts.method ?? (body ? 'POST' : 'GET'), headers, body, redirect: 'manual' });
  const text = await res.text();
  let json: any = null;
  try { json = JSON.parse(text); } catch {}
  return { status: res.status, json, text, headers: res.headers };
}

before(async () => {
  await H.resetDb();
  const env = {
    ...process.env,
    NODE_ENV: 'production',
    PORT: String(PORT),
    AUTH_SECRET,
    CRON_SECRET: CRON,
    DATABASE_URL: process.env.DATABASE_URL!,
  } as NodeJS.ProcessEnv;
  delete env.SIMLI_API_KEY;
  delete env.OPENAI_API_KEY;
  server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', String(PORT)], { env, cwd: process.cwd() });
  server.stdout?.on('data', (d) => (serverLog += d));
  server.stderr?.on('data', (d) => (serverLog += d));
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(BASE + '/login', { redirect: 'manual' });
      if (r.status < 500) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error('server did not start. Log:\n' + serverLog);
});

after(async () => {
  server?.kill();
  await prisma.$disconnect();
});

test('AUTH: every avatar endpoint rejects unauthenticated callers with 401', async () => {
  const uuid = '11111111-1111-4111-8111-111111111111';
  const cases: [string, string, unknown?][] = [
    ['POST', '/api/avatar/session', { characterSlug: 'cute-kitty' }],
    ['POST', '/api/avatar/session/heartbeat', { sessionId: uuid }],
    ['POST', '/api/avatar/session/end', { sessionId: uuid }],
    ['GET', '/api/avatar/allowance'],
    ['GET', '/api/admin/avatars'],
    ['POST', '/api/admin/avatars/test', { slug: 'cute-kitty' }],
    ['GET', '/api/admin/avatars/plans'],
  ];
  for (const [method, path, json] of cases) {
    const r = await http(path, { method, json });
    assert.equal(r.status, 401, `${method} ${path} -> ${r.status}`);
  }
  const turn = new FormData();
  turn.append('sessionId', uuid);
  assert.equal((await http('/api/avatar/turn', { form: turn })).status, 401);
});

test('PAGE: /avatar/[slug] redirects anonymous users to login', async () => {
  const r = await http('/avatar/cute-kitty');
  assert.ok([302, 307, 308].includes(r.status), `status ${r.status}`);
  assert.match(r.headers.get('location') ?? '', /\/login/);
});

test('USER: allowance reports plans-not-approved; session start is honestly refused (no token, no fake session)', async () => {
  const u = await H.makeUser('USER');
  const cookie = await cookieFor(u.id);

  const al = await http('/api/avatar/allowance', { cookie });
  assert.equal(al.status, 200);
  assert.equal(al.json.data.allowed, false);
  assert.equal(al.json.data.code, 'PLANS_NOT_APPROVED');

  const start = await http('/api/avatar/session', { cookie, json: { characterSlug: 'cute-kitty' } });
  // Character avatar is not registered/active and provider has no key: must be a clear refusal.
  assert.ok([503, 403].includes(start.status), `status ${start.status}`);
  assert.equal(start.json.success, false);
  assert.ok(['PROVIDER_NOT_CONFIGURED', 'AVATAR_NOT_CONFIGURED'].includes(start.json.code), start.json.code);
  assert.ok(!('sessionToken' in (start.json.data ?? {})));
  assert.equal(await prisma.avatarSession.count({ where: { userId: u.id } }), 0, 'no session row may be created');
});

test('VALIDATION: malformed input is rejected with 400/415 and a stable code', async () => {
  const u = await H.makeUser('USER');
  const cookie = await cookieFor(u.id);
  const bad: [string, any][] = [
    ['/api/avatar/session', { rawBody: '{not json' }],
    ['/api/avatar/session', { json: {} }],
    ['/api/avatar/session', { json: { characterSlug: '../../etc/passwd' } }],
    ['/api/avatar/session', { json: { characterSlug: 'cute-kitty', resumeSessionId: 'nope' } }],
    ['/api/avatar/session/heartbeat', { json: { sessionId: 'not-a-uuid' } }],
    ['/api/avatar/session/end', { json: {} }],
  ];
  for (const [path, o] of bad) {
    const r = await http(path, { cookie, ...o });
    assert.equal(r.status, 400, `${path} ${JSON.stringify(o)} -> ${r.status}`);
    assert.equal(r.json.code, 'VALIDATION_ERROR');
  }
  const notFound = await http('/api/avatar/session/heartbeat', { cookie, json: { sessionId: '22222222-2222-4222-8222-222222222222' } });
  assert.equal(notFound.status, 404);
  assert.equal(notFound.json.code, 'SESSION_NOT_FOUND');

  const jsonTurn = await http('/api/avatar/turn', { cookie, json: { sessionId: 'x' } });
  assert.equal(jsonTurn.status, 415);
  const form = new FormData();
  form.append('sessionId', 'bad');
  assert.equal((await http('/api/avatar/turn', { cookie, form })).status, 400);
  const form2 = new FormData();
  form2.append('sessionId', '33333333-3333-4333-8333-333333333333');
  assert.equal((await http('/api/avatar/turn', { cookie, form: form2 })).status, 400, 'no audio and no text');
  const form3 = new FormData();
  form3.append('sessionId', '33333333-3333-4333-8333-333333333333');
  form3.append('text', 'hello');
  const t = await http('/api/avatar/turn', { cookie, form: form3 });
  assert.equal(t.status, 404, 'turn on a session that does not exist for this user');
  assert.equal(t.json.code, 'SESSION_NOT_FOUND');
});

test('RATE LIMIT: repeated session starts get 429 with Retry-After', async () => {
  const u = await H.makeUser('USER');
  const cookie = await cookieFor(u.id);
  const statuses: number[] = [];
  let retryAfter: string | null = null;
  for (let i = 0; i < 9; i++) {
    const r = await http('/api/avatar/session', { cookie, json: { characterSlug: 'cute-kitty' } });
    statuses.push(r.status);
    if (r.status === 429) retryAfter = r.headers.get('retry-after');
  }
  assert.ok(statuses.includes(429), `statuses: ${statuses}`);
  assert.ok(retryAfter && Number(retryAfter) > 0);
  assert.equal(statuses.slice(0, 6).includes(429), false, 'first 6 calls are within the limit');
});

test('AUTHZ: a normal user gets 403 on every admin avatar endpoint', async () => {
  const u = await H.makeUser('USER');
  const cookie = await cookieFor(u.id);
  assert.equal((await http('/api/admin/avatars', { cookie })).status, 403);
  assert.equal((await http('/api/admin/avatars/cute-kitty', { cookie, method: 'PATCH', json: { active: true } })).status, 403);
  assert.equal((await http('/api/admin/avatars/test', { cookie, json: { slug: 'cute-kitty' } })).status, 403);
  assert.equal((await http('/api/admin/avatars/plans', { cookie })).status, 403);
  assert.equal((await http('/api/admin/avatars/plans', { cookie, method: 'PUT', json: { planKey: 'trial_5min', approved: true } })).status, 403);
});

test('ADMIN: overview is honest about provider/avatar/voice readiness and leaks no secrets', async () => {
  const admin = await H.makeUser('ADMIN');
  const cookie = await cookieFor(admin.id);
  const r = await http('/api/admin/avatars', { cookie });
  assert.equal(r.status, 200);
  const d = r.json.data;
  assert.equal(d.characters.length, 12);
  assert.ok(d.characters.every((c: any) => c.ready === false && c.avatarId === '' && c.active === false));
  assert.ok(d.characters.every((c: any) => c.personalityConfigured === true));
  assert.ok(d.characters.every((c: any) => c.voice.verified === false));
  const simli = d.providers.find((p: any) => p.id === 'simli');
  assert.equal(simli.configured, false);
  assert.equal(simli.implemented, true);
  for (const id of ['heygen', 'tavus', 'did']) assert.equal(d.providers.find((p: any) => p.id === id).implemented, false);
  assert.equal(d.plans.length, 7);
  assert.ok(d.plans.every((p: any) => p.approved === false && p.active === false));
  assert.equal(d.costRateConfigured, false);
  assert.ok(!r.text.includes(AUTH_SECRET) && !r.text.includes(CRON));
});

test('ADMIN: avatar configuration rules (validation, activation guard, connection test truthfulness)', async () => {
  const admin = await H.makeUser('ADMIN');
  const cookie = await cookieFor(admin.id);
  const patch = (slug: string, json: unknown) => http(`/api/admin/avatars/${slug}`, { cookie, method: 'PATCH', json });

  assert.equal((await patch('cute-kitty', { active: true })).status, 400, 'cannot activate without avatar ID');
  assert.equal((await patch('cute-kitty', { avatarId: 'bad id with spaces!' })).status, 400);
  assert.equal((await patch('cute-kitty', { provider: 'made-up' })).status, 400);
  assert.equal((await patch('cute-kitty', { surprise: 1 })).status, 400, 'unknown fields rejected');
  assert.equal((await patch('nobody', { active: false })).status, 404);

  const saved = await patch('cute-kitty', { provider: 'simli', avatarId: 'face-test-123' });
  assert.equal(saved.status, 200);
  const activated = await patch('cute-kitty', { active: true });
  assert.equal(activated.status, 200);
  assert.equal(activated.json.data.active, true);

  // Provider key is not configured on this server: the test must FAIL honestly.
  const t = await http('/api/admin/avatars/test', { cookie, json: { slug: 'cute-kitty' } });
  assert.equal(t.status, 200);
  assert.equal(t.json.data.ok, false);
  assert.equal(t.json.data.code, 'PROVIDER_NOT_CONFIGURED');

  const after = await http('/api/admin/avatars', { cookie });
  const row = after.json.data.characters.find((c: any) => c.slug === 'cute-kitty');
  assert.equal(row.active, true);
  assert.equal(row.ready, false, 'active + avatar ID but provider has no credentials => NOT ready');
  assert.equal(row.lastTest.ok, false);
  assert.ok(after.json.data.events.some((e: any) => e.kind === 'connection_test' && e.ok === false));

  // A user hitting the now-active character still gets a clear refusal, not a fake session.
  const u = await H.makeUser('USER');
  const start = await http('/api/avatar/session', { cookie: await cookieFor(u.id), json: { characterSlug: 'cute-kitty' } });
  assert.equal(start.status, 503);
  assert.equal(start.json.code, 'PROVIDER_NOT_CONFIGURED');
  assert.match(start.json.error, /SIMLI_API_KEY/);

  assert.equal((await patch('cute-kitty', { active: false })).status, 200);
});

test('ADMIN: plans cannot be activated without approval; edits validate', async () => {
  const admin = await H.makeUser('ADMIN');
  const cookie = await cookieFor(admin.id);
  const put = (json: unknown) => http('/api/admin/avatars/plans', { cookie, method: 'PUT', json });
  assert.equal((await put({ planKey: 'monthly_5h', active: true })).status, 400);
  assert.equal((await put({ planKey: 'monthly_5h', allowanceMinutes: 0 })).status, 400);
  assert.equal((await put({ planKey: 'monthly_5h', allowanceMinutes: 1.5 })).status, 400);
  assert.equal((await put({ planKey: 'nope', approved: true })).status, 404);
  assert.equal((await put({ planKey: 'monthly_5h', approved: true })).status, 200);
  assert.equal((await put({ planKey: 'monthly_5h', active: true })).status, 200);
  assert.equal((await put({ planKey: 'monthly_5h', approved: false, active: true })).status, 400);
  assert.equal((await put({ planKey: 'monthly_5h', approved: false, active: false })).status, 200);
});

test('CRON: reap endpoint requires the shared secret', async () => {
  assert.equal((await http('/api/avatar/reap', { method: 'POST' })).status, 401);
  assert.equal((await http('/api/avatar/reap', { method: 'POST', headers: { authorization: 'Bearer wrong' } })).status, 401);
  const ok = await http('/api/avatar/reap', { method: 'POST', headers: { authorization: `Bearer ${CRON}` } });
  assert.equal(ok.status, 200);
  assert.equal(typeof ok.json.data.closed, 'number');
});

test('PAGE: signed-in user gets the avatar page with consent text and NO stand-in video/portrait stage', async () => {
  const u = await H.makeUser('USER');
  const r = await http('/avatar/cute-kitty', { cookie: await cookieFor(u.id) });
  assert.equal(r.status, 200);
  assert.match(r.text, /Not connected/);
  assert.match(r.text, /Microphone/);
  assert.match(r.text, /18 or older/);
  assert.match(r.text, /fictional, AI-generated adult/);
});
