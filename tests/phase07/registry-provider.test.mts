// Registry + provider adapter tests. No database needed.
// "MOCKED" = fetch is stubbed: proves our request construction and error mapping,
// NOT Simli's real behaviour.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

delete process.env.SIMLI_API_KEY;

const { OFFICIAL_CHARACTERS } = await import('../../src/config/characters');
const { OFFICIAL_AVATAR_PROFILES } = await import('../../src/services/avatar/avatars');
const { getPersonalityBySlug } = await import('../../src/services/ai/personalities');
const { OFFICIAL_VOICE_PROFILES } = await import('../../src/services/voice/voices');
const { getProvider, getProviderStatuses } = await import('../../src/services/avatar/providers');
const { AvatarProviderError } = await import('../../src/services/avatar/providers/types');
const { mockFetch, tokenOk } = await import('./helpers.mts');

test('REGISTRY: 12 characters, consistent slug/name, nothing invented', () => {
  assert.equal(OFFICIAL_AVATAR_PROFILES.length, 12);
  assert.equal(OFFICIAL_CHARACTERS.length, 12);
  for (const c of OFFICIAL_CHARACTERS) {
    const p = OFFICIAL_AVATAR_PROFILES.find((x) => x.slug === c.slug);
    assert.ok(p, `avatar profile for ${c.slug}`);
    assert.equal(p.characterName, c.displayName);
    assert.equal(p.avatarId, '', `${c.slug} avatarId must stay empty`);
    assert.equal(p.active, false, `${c.slug} must start inactive`);
    assert.equal(p.provider, 'simli');
  }
});

test('REGISTRY: every character has an existing portrait file and a personality config', () => {
  for (const c of OFFICIAL_CHARACTERS) {
    const file = path.join(process.cwd(), 'public', c.referenceImage);
    assert.ok(fs.existsSync(file), `portrait missing: ${file}`);
    assert.ok(getPersonalityBySlug(c.slug), `personality missing for ${c.slug}`);
  }
});

test('REGISTRY: unverified provider voice IDs are empty for all 12', () => {
  assert.equal(OFFICIAL_VOICE_PROFILES.length, 12);
  for (const v of OFFICIAL_VOICE_PROFILES) {
    assert.equal(v.voiceId, '', `${v.slug} voiceId must be empty until verified`);
    assert.equal(v.status, 'provisional');
  }
});

test('PROVIDER (no key): simli reports not configured and refuses honestly', async () => {
  const simli = getProvider('simli')!;
  assert.equal(simli.implemented, true);
  assert.equal(simli.isConfigured(), false);
  await assert.rejects(
    () => simli.createSession({ avatarId: 'x', maxSessionSeconds: 60, maxIdleSeconds: 30 }),
    (e: unknown) => e instanceof AvatarProviderError && e.code === 'PROVIDER_NOT_CONFIGURED'
  );
  const t = await simli.testConnection('x');
  assert.equal(t.ok, false);
  assert.equal(t.code, 'PROVIDER_NOT_CONFIGURED');
});

test('PROVIDER: heygen/tavus/did are NOT implemented and never fabricate sessions', async () => {
  for (const id of ['heygen', 'tavus', 'did']) {
    const p = getProvider(id)!;
    assert.equal(p.implemented, false);
    assert.equal(p.isConfigured(), false);
    await assert.rejects(
      () => p.createSession({ avatarId: 'x', maxSessionSeconds: 60, maxIdleSeconds: 30 }),
      (e: unknown) => e instanceof AvatarProviderError && e.code === 'PROVIDER_NOT_IMPLEMENTED'
    );
    assert.equal((await p.testConnection('x')).ok, false);
  }
});

test('PROVIDER: status list exposes no secret values', () => {
  process.env.SIMLI_API_KEY = 'super-secret-value';
  const json = JSON.stringify(getProviderStatuses());
  assert.ok(!json.includes('super-secret-value'));
  delete process.env.SIMLI_API_KEY;
});

test('PROVIDER (MOCKED fetch): token request matches the SDK contract', async () => {
  process.env.SIMLI_API_KEY = 'test-key-not-real';
  const m = mockFetch(() => tokenOk());
  try {
    const creds = await getProvider('simli')!.createSession({ avatarId: 'face-123', maxSessionSeconds: 300, maxIdleSeconds: 120 });
    assert.equal(creds.sessionToken, 'MOCK_TOKEN');
    assert.equal(m.calls.length, 1);
    assert.equal(m.calls[0].url, 'https://api.simli.ai/compose/token');
    assert.equal(m.calls[0].init.method, 'POST');
    const headers = m.calls[0].init.headers as Record<string, string>;
    assert.equal(headers['x-simli-api-key'], 'test-key-not-real');
    const body = JSON.parse(String(m.calls[0].init.body));
    assert.deepEqual(body, { faceId: 'face-123', maxSessionLength: 300, maxIdleTime: 120 });
  } finally {
    m.restore();
    delete process.env.SIMLI_API_KEY;
  }
});

test('PROVIDER (MOCKED fetch): HTTP error, missing token, timeout and network error map to PROVIDER_ERROR without leaking the key', async () => {
  process.env.SIMLI_API_KEY = 'test-key-not-real';
  const simli = getProvider('simli')!;
  const cases: [string, () => Response | Promise<Response>][] = [
    ['http 401', () => new Response('bad key', { status: 401 })],
    ['no token', () => new Response('{}', { status: 200 })],
    ['abort', () => { const e = new Error('aborted'); e.name = 'AbortError'; throw e; }],
    ['network', () => { throw new Error('ECONNRESET'); }],
  ];
  for (const [name, h] of cases) {
    const m = mockFetch(h);
    try {
      await assert.rejects(
        () => simli.createSession({ avatarId: 'face', maxSessionSeconds: 60, maxIdleSeconds: 30 }),
        (e: unknown) => {
          assert.ok(e instanceof AvatarProviderError, name);
          assert.equal(e.code, 'PROVIDER_ERROR', name);
          assert.ok(!e.message.includes('test-key-not-real'), `${name} leaked key`);
          return true;
        }
      );
    } finally {
      m.restore();
    }
  }
  const t = await (async () => {
    const m = mockFetch(() => new Response('nope', { status: 403 }));
    try { return await simli.testConnection('face'); } finally { m.restore(); }
  })();
  assert.equal(t.ok, false, 'a rejected provider response must never be reported as success');
  delete process.env.SIMLI_API_KEY;
});

test('PROVIDER (MOCKED fetch): testConnection success wording does not claim live video works', async () => {
  process.env.SIMLI_API_KEY = 'test-key-not-real';
  const m = mockFetch(() => tokenOk());
  try {
    const r = await getProvider('simli')!.testConnection('face');
    assert.equal(r.ok, true);
    assert.match(r.message, /does NOT prove live video/i);
  } finally {
    m.restore();
    delete process.env.SIMLI_API_KEY;
  }
});
