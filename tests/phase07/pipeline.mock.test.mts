// Voice -> personality -> TTS -> avatar pipeline WIRING tests.
// MOCKED: OpenAI + Simli HTTP calls (no credentials available). Real: our code, DB, session gates.
// This proves our integration logic, NOT that any provider works.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';

const H = await import('./helpers.mts');
const { prisma } = H;
delete process.env.OPENAI_API_KEY;
delete process.env.ANTHROPIC_API_KEY;
delete process.env.AI_PROVIDER_URL;
delete process.env.ELEVENLABS_API_KEY;
delete process.env.DEEPGRAM_API_KEY;
process.env.SIMLI_API_KEY = 'test-key-not-real';

const S = await import('../../src/services/avatar/session');
const A = await import('../../src/services/avatar/index');
const { ApiError } = await import('../../src/lib/api-error');

const T0 = new Date();
let userId: string;
let sessionId: string;
let reply = 'Hi there! Lovely to hear from you.';
let transcript = 'hello cute kitty';
let calls: string[] = [];
let ttsBody: any = null;

const orig = globalThis.fetch;
function install() {
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    calls.push(url);
    if (url.includes('simli.ai/compose/token')) return H.tokenOk();
    if (url.includes('/v1/audio/transcriptions')) {
      return new Response(JSON.stringify({ text: transcript }), { status: 200, headers: { 'content-type': 'application/json' } });
    }
    if (url.includes('/v1/chat/completions')) {
      return new Response(
        JSON.stringify({ choices: [{ message: { role: 'assistant', content: reply } }], usage: { prompt_tokens: 5, completion_tokens: 7, total_tokens: 12 }, model: 'mock' }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    }
    if (url.includes('/v1/audio/speech')) {
      ttsBody = JSON.parse(String(init?.body));
      return new Response(new Uint8Array([0x49, 0x44, 0x33, 1, 2, 3, 4]), { status: 200, headers: { 'content-type': 'audio/mpeg' } });
    }
    throw new Error('unexpected fetch ' + url);
  }) as typeof fetch;
}

before(async () => {
  await H.resetDb();
  await H.setAvatarConfig('cute-kitty', { provider: 'simli', avatarId: 'face-A', active: true });
  await H.approvePlan('trial_5min');
  const u = await H.makeUser('USER');
  userId = u.id;
  install();
  sessionId = (await S.startAvatarSession(userId, 'cute-kitty', { now: T0 })).sessionId;
});
after(async () => {
  globalThis.fetch = orig;
  await prisma.$disconnect();
});

async function code(p: Promise<unknown>) {
  try { await p; return 'NO_ERROR'; } catch (e) { return e instanceof ApiError ? e.code : `OTHER:${(e as Error).message}`; }
}

test('GATES: with no AI/STT/TTS configured the turn FAILS clearly (no fake reply, no fake audio)', async () => {
  const before = await prisma.conversationMessage.count();
  assert.equal(await code(A.processAvatarTurn(userId, { sessionId, text: 'hi' })), 'AI_NOT_CONFIGURED');
  assert.equal(await prisma.conversationMessage.count(), before, 'nothing saved on a refused turn');
});

test('GATES: AI configured but no STT -> audio turn refused', async () => {
  process.env.ANTHROPIC_API_KEY = 'x'; // AI configured, but no STT key
  try {
    assert.equal(
      await code(A.processAvatarTurn(userId, { sessionId, audioBuffer: Buffer.from([1, 2, 3]), mimeType: 'audio/webm' })),
      'STT_NOT_CONFIGURED'
    );
    // and TTS: text turn but no TTS provider
    assert.equal(await code(A.processAvatarTurn(userId, { sessionId, text: 'hi' })), 'TTS_NOT_CONFIGURED');
  } finally {
    delete process.env.ANTHROPIC_API_KEY;
  }
});

test('PIPELINE (MOCKED providers): speech -> STT -> personality -> reply -> TTS, saved, character from session', async () => {
  process.env.OPENAI_API_KEY = 'test-openai-not-real';
  calls = [];
  ttsBody = null;
  const r = await A.processAvatarTurn(userId, { sessionId, audioBuffer: Buffer.from([1, 2, 3, 4]), mimeType: 'audio/webm' });
  assert.equal(r.userTranscript, 'hello cute kitty');
  assert.equal(r.aiResponseText, reply);
  assert.ok(r.audioBase64.length > 0);
  assert.equal(r.audioMimeType, 'audio/mpeg');
  assert.ok(typeof r.tone.label === 'string');

  // Order of provider calls: STT -> chat -> TTS.
  const order = calls.filter((u) => !u.includes('simli')).map((u) => (u.includes('transcriptions') ? 'stt' : u.includes('chat') ? 'llm' : 'tts'));
  assert.deepEqual(order, ['stt', 'llm', 'tts']);

  // Unverified voice ID is empty -> OpenAI built-in fallback voice used (documented voice name), not an invented ID.
  assert.ok(['alloy', 'echo', 'fable', 'onyx', 'nova', 'shimmer'].includes(ttsBody.voice));
  assert.equal(ttsBody.input, reply);

  // Persistence + accounting.
  const msgs = await prisma.conversationMessage.findMany({ orderBy: { createdAt: 'asc' } });
  assert.deepEqual(msgs.map((m) => m.role), ['USER', 'ASSISTANT']);
  assert.equal(msgs[0].content, 'hello cute kitty');
  const row = await prisma.avatarSession.findUniqueOrThrow({ where: { id: sessionId } });
  assert.equal(row.turnCount, 1);
  const conv = await prisma.conversation.findFirstOrThrow({ include: { character: true } });
  assert.equal(conv.character.slug, 'cute-kitty');
  assert.equal(conv.userId, userId);
});

test('PIPELINE: the system prompt sent to the LLM carries the character personality and safety rules', async () => {
  let sentMessages: any[] = [];
  const prev = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    if (url.includes('/v1/chat/completions')) sentMessages = JSON.parse(String(init?.body)).messages;
    return prev(input as RequestInfo, init);
  }) as typeof fetch;
  try {
    await A.processAvatarTurn(userId, { sessionId, text: 'tell me about yourself' });
  } finally {
    globalThis.fetch = prev;
  }
  const sys = sentMessages.find((m) => m.role === 'system')?.content as string;
  assert.ok(sys && sys.length > 200, 'system prompt present');
  assert.match(sys, /Cute Kitty/);
  assert.match(sys, /adult/i);
});

test('PIPELINE: empty transcript is an error; the server never invents what the user said', async () => {
  transcript = '';
  try {
    assert.equal(await code(A.processAvatarTurn(userId, { sessionId, audioBuffer: Buffer.from([9, 9, 9]), mimeType: 'audio/webm' })), 'VALIDATION_ERROR');
  } finally {
    transcript = 'hello cute kitty';
  }
});

test('GREETING: character speaks its configured greeting; no user message is fabricated', async () => {
  const before = await prisma.conversationMessage.count({ where: { role: 'USER' } });
  const g = await A.processAvatarGreeting(userId, sessionId);
  assert.ok(g.aiResponseText.length > 0);
  assert.ok(g.audioBase64.length > 0);
  assert.equal(await prisma.conversationMessage.count({ where: { role: 'USER' } }), before);
});

test('SESSION GATE: turns on an ended session or a foreign session are refused', async () => {
  const other = await H.makeUser('USER');
  assert.equal(await code(A.processAvatarTurn(other.id, { sessionId, text: 'hi' })), 'SESSION_NOT_FOUND');
  await S.endAvatarSession(userId, sessionId, 'user', new Date(T0.getTime() + 5000));
  assert.equal(await code(A.processAvatarTurn(userId, { sessionId, text: 'hi' })), 'SESSION_EXPIRED');
  assert.equal(await code(A.processAvatarGreeting(userId, sessionId)), 'SESSION_EXPIRED');
});
