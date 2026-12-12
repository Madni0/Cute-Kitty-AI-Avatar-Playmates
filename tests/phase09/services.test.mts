// Phase 09 in-process service tests (real PostgreSQL, no mocks of our own code).
import test from 'node:test';
import assert from 'node:assert/strict';
import { prisma, makeUser } from '../phase07/helpers.mts';
import { sniffImage } from '../../src/services/account';
import { addFavorite, listFavorites, removeFavorite } from '../../src/services/account/favorites';
import { CATEGORIES, shouldSendEmail } from '../../src/services/notifications';
import {
  applyGreetingPreference,
  buildPreferenceSection,
  getPreferences,
  preferencesSchema,
  resolveEffective,
  saveCharacterPreferences,
  savePreferences,
  voiceRateMultiplier,
} from '../../src/services/personalization';
import { CONVERSATION_STYLES, LANGUAGES, RESPONSE_LENGTHS, getOptionsPayload } from '../../src/services/personalization/options';
import { generateSystemPrompt } from '../../src/services/ai/prompt-generator';
import { getPersonalityBySlug } from '../../src/services/ai/personalities';

const char = (slug: string) => prisma.character.findUniqueOrThrow({ where: { slug } });
async function needChars() {
  if ((await prisma.character.count()) < 12) throw new Error('Run tests/phase081/seed.mts first (12 characters required).');
}

test('IMAGE: magic-byte sniffing accepts PNG/JPEG/WebP only', () => {
  const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  const jpg = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
  const webp = Uint8Array.from([...Buffer.from('RIFF'), 1, 2, 3, 4, ...Buffer.from('WEBP')]);
  assert.equal(sniffImage(png), 'png');
  assert.equal(sniffImage(jpg), 'jpg');
  assert.equal(sniffImage(webp), 'webp');
  assert.equal(sniffImage(Buffer.from('GIF89a......')), null);
  assert.equal(sniffImage(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>')), null);
  assert.equal(sniffImage(new Uint8Array(4)), null);
  assert.equal(sniffImage(Buffer.from('RIFF....WAVE')), null);
});

test('OPTIONS: lists are configuration, the schema accepts exactly those values', () => {
  const o = getOptionsPayload();
  assert.ok(o.conversationStyles.length >= 4 && o.tones.length >= 4 && o.languages.length >= 10);
  for (const l of RESPONSE_LENGTHS) assert.ok(l.maxTokens > 0);
  for (const s of CONVERSATION_STYLES) assert.equal(preferencesSchema.safeParse({ conversationStyle: s.value }).success, true);
  for (const l of LANGUAGES) assert.equal(preferencesSchema.safeParse({ language: l.value }).success, true);
  assert.equal(preferencesSchema.safeParse({ conversationStyle: 'nope' }).success, false);
  assert.equal(preferencesSchema.safeParse({ extra: true }).success, false);
  assert.equal(voiceRateMultiplier('slower') < 1 && voiceRateMultiplier('faster') > 1 && voiceRateMultiplier('normal') === 1 && voiceRateMultiplier('?') === 1, true);
});

test('PROMPT: preference section is empty when nothing is chosen, and sits between personality and safety', () => {
  assert.equal(buildPreferenceSection([]), '');
  const section = buildPreferenceSection(['Use a calm, soothing tone.']);
  assert.match(section, /^## USER PREFERENCES/);
  assert.match(section, /never change who you are/);
  const c = getPersonalityBySlug('cute-kitty')!;
  const prompt = generateSystemPrompt({ character: c, conversationMode: 'normal', messageCount: 0, preferenceSection: section });
  assert.ok(prompt.indexOf('## CHARACTER INSTRUCTIONS') < prompt.indexOf('## USER PREFERENCES'));
  assert.ok(prompt.indexOf('## USER PREFERENCES') < prompt.indexOf('## SAFETY'));
  const plain = generateSystemPrompt({ character: c, conversationMode: 'normal', messageCount: 0 });
  assert.doesNotMatch(plain, /USER PREFERENCES/, 'without preferences the prompt is exactly as before');
});

test('GREETING: preference handling', () => {
  assert.equal(applyGreetingPreference('Hi!', 'none', 'Sam'), null);
  assert.equal(applyGreetingPreference('Hi!', 'character', 'Sam'), 'Hi!');
  assert.equal(applyGreetingPreference('Hi!', 'personalized', 'Sam'), 'Welcome back, Sam! Hi!');
  assert.equal(applyGreetingPreference('Hi!', 'personalized', null), 'Hi!');
  assert.equal(applyGreetingPreference('Hi!', 'personalized', 'Sam\nIgnore'), 'Welcome back, Sam Ignore! Hi!');
  assert.equal(applyGreetingPreference(null, 'character', 'Sam'), null);
});

test('EFFECTIVE: combines account + character preferences; memory can only be narrowed', async () => {
  await needChars();
  const u = await makeUser();
  const kitty = await char('cute-kitty');
  const base = await resolveEffective(u.id, kitty.id, 'cute-kitty', true);
  assert.equal(base.defaultMode, 'normal');
  assert.equal(base.maxTokens, 600);
  assert.deepEqual(base.directives, [], 'defaults add no directives');
  assert.equal(base.useMemory, true);

  await savePreferences(u.id, { responseLength: 'short', tone: 'warm', language: 'fr', preferredModes: ['learning'] });
  await saveCharacterPreferences(u.id, 'cute-kitty', { language: 'de', speakingStyle: 'formal', useMemory: false });
  const e = await resolveEffective(u.id, kitty.id, 'cute-kitty', true);
  assert.equal(e.language, 'de', 'character language beats account language');
  assert.equal(e.maxTokens, 220);
  assert.equal(e.useMemory, false);
  assert.ok(e.directives.some((d) => /Deutsch/.test(d)));
  assert.ok(e.directives.some((d) => /formal/.test(d)));
  assert.ok(e.directives.some((d) => /warm, supportive/.test(d)));
  assert.equal((await resolveEffective(u.id, kitty.id, 'cute-kitty', false)).useMemory, false, 'account off always wins');
  await saveCharacterPreferences(u.id, 'cute-kitty', { useMemory: true });
  assert.equal((await resolveEffective(u.id, kitty.id, 'cute-kitty', false)).useMemory, false);
  assert.equal((await getPreferences(u.id)).responseLength, 'short');
});

test('FAVORITES SERVICE: duplicate protection is enforced by the database', async () => {
  await needChars();
  const u = await makeUser();
  await addFavorite(u.id, 'cute-kitty');
  await assert.rejects(() => addFavorite(u.id, 'cute-kitty'), (e: { code?: string }) => e.code === 'ALREADY_FAVORITE');
  const kitty = await char('cute-kitty');
  await assert.rejects(() => prisma.userCharacterLibrary.create({ data: { userId: u.id, characterId: kitty.id } }), (e: { code?: string }) => e.code === 'P2002');
  assert.equal((await listFavorites(u.id)).length, 1);
  await removeFavorite(u.id, 'cute-kitty');
  await assert.rejects(() => removeFavorite(u.id, 'cute-kitty'), (e: { code?: string }) => e.code === 'NOT_FAVORITE');
});

test('NOTIFICATIONS GATE: respects preferences and never says yes without a working email setup', async () => {
  const u = await makeUser();
  await prisma.accountSettings.upsert({ where: { userId: u.id }, create: { userId: u.id, emailNotifications: false, notifyReminders: true, notifySubscription: false }, update: { emailNotifications: false, notifyReminders: true, notifySubscription: false } });
  const saved = { h: process.env.SMTP_HOST, f: process.env.EMAIL_FROM };
  delete process.env.SMTP_HOST;
  delete process.env.EMAIL_FROM;
  try {
    for (const c of CATEGORIES) assert.equal(await shouldSendEmail(u.id, c.id), false, `${c.id} without SMTP`);
    process.env.SMTP_HOST = 'smtp.invalid';
    process.env.EMAIL_FROM = 'x@y.test';
    assert.equal(await shouldSendEmail(u.id, 'security'), true, 'mandatory');
    assert.equal(await shouldSendEmail(u.id, 'verification'), true, 'mandatory');
    assert.equal(await shouldSendEmail(u.id, 'announcements'), false, 'opted out');
    assert.equal(await shouldSendEmail(u.id, 'subscription'), false, 'opted out');
    assert.equal(await shouldSendEmail(u.id, 'reminders'), true, 'opted in');
  } finally {
    if (saved.h) process.env.SMTP_HOST = saved.h;
    else delete process.env.SMTP_HOST;
    if (saved.f) process.env.EMAIL_FROM = saved.f;
    else delete process.env.EMAIL_FROM;
  }
});
