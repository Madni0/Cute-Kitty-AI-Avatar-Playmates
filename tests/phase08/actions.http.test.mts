// Phase 08 HTTP tests: REAL `next start` production server + REAL PostgreSQL.
// There is no provider key, so sessions cannot be started through the API here. Active AvatarSession
// rows are inserted directly into the test database so the action endpoints can be exercised.
// No provider is contacted at all in this file.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import { SignJWT } from 'jose';

const PORT = 3113;
const BASE = `http://127.0.0.1:${PORT}`;
const AUTH_SECRET = 'test-auth-secret-not-real';
process.env.AUTH_SECRET = AUTH_SECRET;

const H = await import('../phase07/helpers.mts');
const { prisma } = H;
const { ACTION_DEFINITIONS } = await import('../../src/services/avatar/actions/registry');

let server: ChildProcess;
let serverLog = '';

async function cookieFor(userId: string): Promise<string> {
  const session = await prisma.session.create({ data: { userId, token: crypto.randomUUID(), expiresAt: new Date(Date.now() + 3600_000) } });
  const jwt = await new SignJWT({ sessionId: session.id, userId })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('1h')
    .sign(new TextEncoder().encode(AUTH_SECRET));
  return `ck_session=${jwt}`;
}

async function http(path: string, opts: { method?: string; cookie?: string; json?: unknown; rawBody?: string } = {}) {
  const headers: Record<string, string> = {};
  if (opts.cookie) headers.cookie = opts.cookie;
  let body: string | undefined;
  if (opts.json !== undefined) { headers['content-type'] = 'application/json'; body = JSON.stringify(opts.json); }
  else if (opts.rawBody !== undefined) { headers['content-type'] = 'application/json'; body = opts.rawBody; }
  const res = await fetch(BASE + path, { method: opts.method ?? (body ? 'POST' : 'GET'), headers, body, redirect: 'manual' });
  const text = await res.text();
  let json: any = null;
  try { json = JSON.parse(text); } catch {}
  return { status: res.status, json, text, headers: res.headers };
}

async function userWithSession(slug = 'cute-kitty', role: 'USER' | 'ADMIN' = 'USER') {
  const u = await H.makeUser(role);
  const ch = await prisma.character.findUniqueOrThrow({ where: { slug } });
  const s = await prisma.avatarSession.create({
    data: { userId: u.id, characterId: ch.id, provider: 'simli', status: 'active', expiresAt: new Date(Date.now() + 3600_000) },
  });
  return { user: u, sessionId: s.id, cookie: await cookieFor(u.id) };
}
const exec = (cookie: string, sessionId: string, actionId: string, params?: unknown) =>
  http('/api/avatar/actions/execute', { cookie, json: { sessionId, actionId, params } });

before(async () => {
  await H.resetDb();
  const env = { ...process.env, NODE_ENV: 'production', PORT: String(PORT), AUTH_SECRET, DATABASE_URL: process.env.DATABASE_URL! } as NodeJS.ProcessEnv;
  for (const k of ['SIMLI_API_KEY', 'OPENAI_API_KEY']) delete env[k];
  server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', String(PORT)], { env, cwd: process.cwd() });
  server.stdout?.on('data', (d) => (serverLog += d));
  server.stderr?.on('data', (d) => (serverLog += d));
  for (let i = 0; i < 60; i++) {
    try { const r = await fetch(BASE + '/login', { redirect: 'manual' }); if (r.status < 500) return; } catch {}
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error('server did not start. Log:\n' + serverLog);
});
after(async () => {
  server?.kill();
  await prisma.$disconnect();
});

test('AUTH: action endpoints reject unauthenticated callers', async () => {
  const uuid = '11111111-1111-4111-8111-111111111111';
  assert.equal((await http('/api/avatar/actions/execute', { json: { sessionId: uuid, actionId: 'mode.set', params: { mode: 'games' } } })).status, 401);
  assert.equal((await http('/api/avatar/actions/report', { json: { sessionId: uuid, logId: uuid, status: 'executed' } })).status, 401);
  assert.equal((await http('/api/admin/avatar-actions')).status, 401);
  assert.equal((await http('/api/admin/avatar-actions', { method: 'PUT', json: { actionId: 'mood.set', enabled: false } })).status, 401);
  const page = await http('/admin/avatar-actions');
  assert.ok([302, 307, 308].includes(page.status));
  assert.match(page.headers.get('location') ?? '', /\/login/);
});

test('VALIDATION: malformed execute/report requests are rejected with 400', async () => {
  const { cookie, sessionId } = await userWithSession();
  const bad: unknown[] = [
    { rawBody: '{nope' },
    { json: {} },
    { json: { sessionId: 'not-a-uuid', actionId: 'mode.set' } },
    { json: { sessionId, actionId: 'MODE SET' } },
    { json: { sessionId, actionId: 'mode.set; rm -rf /' } },
    { json: { sessionId, actionId: 'mode.set', extra: true } },
    { json: { sessionId, actionId: 'mode.set', params: 'games' } },
  ];
  for (const b of bad) {
    const r = await http('/api/avatar/actions/execute', { cookie, ...(b as object) });
    assert.equal(r.status, 400, JSON.stringify(b));
    assert.equal(r.json.code, 'VALIDATION_ERROR');
  }
  const unknown = await exec(cookie, sessionId, 'admin.nuke');
  assert.equal(unknown.status, 400);
  assert.equal(unknown.json.code, 'VALIDATION_ERROR');
  const uuid = '22222222-2222-4222-8222-222222222222';
  for (const b of [{}, { sessionId, logId: 'x', status: 'executed' }, { sessionId, logId: uuid, status: 'applied' }, { sessionId, logId: uuid, status: 'executed', extra: 1 }]) {
    assert.equal((await http('/api/avatar/actions/report', { cookie, json: b })).status, 400, JSON.stringify(b));
  }
});

test('EXECUTE: real outcomes for supported, unsupported, invalid and character-restricted actions', async () => {
  const { cookie, sessionId } = await userWithSession('date-mate');

  const ok = await exec(cookie, sessionId, 'mode.set', { mode: 'roleplay' });
  assert.equal(ok.status, 200);
  assert.equal(ok.json.data.outcomes[0].status, 'applied');
  assert.equal(ok.json.data.state.mode, 'roleplay');

  const char = await exec(cookie, sessionId, 'mode.set', { mode: 'storytelling' });
  assert.equal(char.json.data.outcomes[0].status, 'unsupported_by_character');
  assert.equal(char.json.data.state.mode, 'roleplay');

  const unsupported = await exec(cookie, sessionId, 'gesture.wave', {});
  assert.equal(unsupported.json.data.outcomes[0].status, 'unsupported_by_provider');
  assert.equal(unsupported.json.data.outcomes[0].clientCommand, undefined);

  const invalid = await exec(cookie, sessionId, 'mood.set', { mood: 'grumpy' });
  assert.equal(invalid.json.data.outcomes[0].status, 'rejected_invalid');

  const unsafe = await exec(cookie, sessionId, 'activity.roleplay', { scenario: 'a high school student' });
  assert.equal(unsafe.json.data.outcomes[0].status, 'rejected_safety');

  const stop = await exec(cookie, sessionId, 'control.stop_speaking', {});
  assert.equal(stop.json.data.outcomes[0].status, 'dispatched');
  assert.deepEqual(stop.json.data.outcomes[0].clientCommand, { type: 'interrupt' });
});

test('OWNERSHIP + LIFECYCLE: other users get 404, ended sessions get 410', async () => {
  const a = await userWithSession();
  const b = await userWithSession('date-mate');
  const r = await exec(b.cookie, a.sessionId, 'mode.set', { mode: 'games' });
  assert.equal(r.status, 404);
  assert.equal(r.json.code, 'SESSION_NOT_FOUND');
  const st = (await prisma.avatarSession.findUniqueOrThrow({ where: { id: a.sessionId } })).metadata as any;
  assert.equal(st?.interaction, undefined, "the intruder's request changed nothing");

  await prisma.avatarSession.update({ where: { id: a.sessionId }, data: { status: 'completed', endedAt: new Date() } });
  const ended = await exec(a.cookie, a.sessionId, 'mode.set', { mode: 'games' });
  assert.equal(ended.status, 410);
  assert.equal(ended.json.code, 'SESSION_EXPIRED');
});

test('REPORT: only the owner can finalise a dispatched action, once', async () => {
  const a = await userWithSession();
  const b = await userWithSession('date-mate');
  const cam = await exec(a.cookie, a.sessionId, 'view.camera', { zoom: 'in' });
  const log = cam.json.data.outcomes[0];
  assert.equal(log.status, 'dispatched');
  assert.deepEqual(log.clientCommand, { type: 'camera', zoom: 'in' });

  const other = await http('/api/avatar/actions/report', { cookie: b.cookie, json: { sessionId: b.sessionId, logId: log.logId, status: 'executed' } });
  assert.equal(other.status, 404);
  const first = await http('/api/avatar/actions/report', { cookie: a.cookie, json: { sessionId: a.sessionId, logId: log.logId, status: 'failed', error: 'warning: not Trinity-2' } });
  assert.equal(first.status, 200);
  const second = await http('/api/avatar/actions/report', { cookie: a.cookie, json: { sessionId: a.sessionId, logId: log.logId, status: 'executed' } });
  assert.equal(second.status, 409);
  const row = await prisma.avatarActionLog.findUniqueOrThrow({ where: { id: log.logId } });
  assert.equal(row.status, 'failed');
});

test('RATE LIMIT: repeated same action is throttled per user; route has its own 429 limit', async () => {
  const a = await userWithSession();
  const statuses: string[] = [];
  for (let i = 0; i < 12; i++) {
    const r = await exec(a.cookie, a.sessionId, 'mood.set', { mood: 'calm' });
    assert.equal(r.status, 200);
    statuses.push(r.json.data.outcomes[0].status);
  }
  assert.equal(statuses.filter((s) => s === 'rate_limited').length, 2, JSON.stringify(statuses));

  const b = await userWithSession('date-mate');
  const codes: number[] = [];
  let retry: string | null = null;
  for (let i = 0; i < 34; i++) {
    const r = await exec(b.cookie, b.sessionId, i % 2 ? 'mode.set' : 'voice.pace', i % 2 ? { mode: 'normal' } : { pace: 'normal' });
    codes.push(r.status);
    if (r.status === 429) retry = r.headers.get('retry-after');
  }
  assert.ok(codes.includes(429), JSON.stringify(codes));
  assert.ok(retry && Number(retry) > 0);
  assert.equal(codes.slice(0, 30).includes(429), false);
});

test('ADMIN: authorization, switches and the "never claim support" rule', async () => {
  const user = await userWithSession();
  const admin = await H.makeUser('ADMIN');
  const adminCookie = await cookieFor(admin.id);
  const put = (c: string, json: unknown) => http('/api/admin/avatar-actions', { cookie: c, method: 'PUT', json });

  assert.equal((await http('/api/admin/avatar-actions', { cookie: user.cookie })).status, 403);
  assert.equal((await put(user.cookie, { actionId: 'mood.set', enabled: false })).status, 403);

  const o = await http('/api/admin/avatar-actions', { cookie: adminCookie });
  assert.equal(o.status, 200);
  const d = o.json.data;
  assert.equal(d.actions.length, ACTION_DEFINITIONS.length);
  const wave = d.actions.find((a: any) => a.id === 'gesture.wave');
  assert.equal(wave.perProvider.find((p: any) => p.provider === 'simli').supportedByProvider, false);
  assert.equal(wave.perProvider.every((p: any) => p.effective === false), true);
  assert.equal(d.actions.find((a: any) => a.id === 'control.stop_speaking').perProvider.find((p: any) => p.provider === 'simli').effective, true);
  assert.equal(d.providers.find((p: any) => p.id === 'simli').capabilities.camera_control.supported, true);
  assert.equal(d.providers.find((p: any) => p.id === 'heygen').capabilities.camera_control.supported, false);

  // rules
  assert.equal((await put(adminCookie, { actionId: 'expression.set', provider: 'simli', enabled: true })).status, 400);
  assert.equal((await put(adminCookie, { actionId: 'gesture.wave', provider: 'heygen', enabled: true })).status, 400);
  assert.equal((await put(adminCookie, { actionId: 'nope.nope', enabled: true })).status, 400);
  assert.equal((await put(adminCookie, { actionId: 'mood.set', provider: 'zzz', enabled: false })).status, 400);
  assert.equal((await put(adminCookie, { actionId: 'mood.set', enabled: 'yes' })).status, 400);
  assert.equal((await put(adminCookie, { actionId: 'mood.set', enabled: false, extra: 1 })).status, 400);

  // disabling really stops execution for users, enabling restores it
  assert.equal((await put(adminCookie, { actionId: 'mood.set', enabled: false })).status, 200);
  const blocked = await exec(user.cookie, user.sessionId, 'mood.set', { mood: 'gentle' });
  assert.equal(blocked.json.data.outcomes[0].status, 'disabled');
  assert.equal((await put(adminCookie, { actionId: 'mood.set', enabled: true })).status, 200);
  const back = await exec(user.cookie, user.sessionId, 'mood.set', { mood: 'gentle' });
  assert.equal(back.json.data.outcomes[0].status, 'applied');

  // usage + errors are reflected
  const after = (await http('/api/admin/avatar-actions', { cookie: adminCookie })).json.data;
  assert.ok(after.actions.find((a: any) => a.id === 'mood.set').usageTotal30d >= 2);
  assert.ok(after.errors.some((e: any) => e.status === 'rejected_safety' || e.status === 'failed' || e.status === 'rejected_invalid'));
});

test('PAGE: admin sees the actions page', async () => {
  const admin = await H.makeUser('ADMIN');
  const r = await http('/admin/avatar-actions', { cookie: await cookieFor(admin.id) });
  assert.equal(r.status, 200);
});
