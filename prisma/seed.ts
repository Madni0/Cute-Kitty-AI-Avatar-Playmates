// =============================================================
// Seed SQL Generator — Cloudflare D1
// =============================================================
// D1 only exists inside Cloudflare (there is no network path to it from a plain Node script), so this
// no longer connects to a database directly. It writes prisma/seed.sql — the 12 official characters
// and a default admin user as plain SQL, safe to re-run (it skips rows that already exist) — for you
// to apply with D1 directly:
//
//   npx cf d1 query <database-name> --sql "$(cat prisma/seed.sql)"   (the real, deployed database;
//                                                                     cf d1 query has no --file flag)
//   or paste prisma/seed.sql into the D1 console in the Cloudflare dashboard.
//
// For the local dev D1 used by `vite dev`/`vite preview` (a Miniflare-backed SQLite file under
// .cloudflare/state/v3/d1/), apply it with any SQLite tool directly against that file instead —
// `cf d1 query --local` does not support applying SQL to it.
//
// Run with: npx tsx prisma/seed.ts
// =============================================================

import { randomUUID } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';

interface SeedCharacter {
  slug: string;
  displayName: string;
  description: string;
  referenceImage: string;
  status: 'AVAILABLE' | 'COMING_SOON' | 'PREMIUM' | 'DISABLED';
  order: number;
  tags: string[];
}

const OFFICIAL_CHARACTERS: SeedCharacter[] = [
  { slug: 'cute-kitty', displayName: 'Cute Kitty', description: 'The signature character of the platform.', referenceImage: '/assets/characters/cute-kitty/profile.jpg', status: 'AVAILABLE', order: 1, tags: ['featured', 'signature'] },
  { slug: 'date-mate', displayName: 'Date Mate', description: 'Your ideal companion for a memorable evening.', referenceImage: '/assets/characters/date-mate/profile.jpg', status: 'AVAILABLE', order: 2, tags: ['featured'] },
  { slug: 'fairy-roleplay', displayName: 'Fairy Roleplay', description: 'An enchanting fantasy character with magical charm.', referenceImage: '/assets/characters/fairy-roleplay/profile.jpg', status: 'AVAILABLE', order: 3, tags: ['fantasy'] },
  { slug: 'girlfriend', displayName: 'Girlfriend', description: 'A warm and caring companion experience.', referenceImage: '/assets/characters/girlfriend/profile.jpg', status: 'AVAILABLE', order: 4, tags: ['featured'] },
  { slug: 'lingerie-model-mature', displayName: 'Lingerie Model – Mature', description: 'A sophisticated and confident character.', referenceImage: '/assets/characters/lingerie-model-mature/profile.jpg', status: 'AVAILABLE', order: 5, tags: ['premium'] },
  { slug: 'lingerie-model-young', displayName: 'Lingerie Model – Young', description: 'A vibrant and fashionable character.', referenceImage: '/assets/characters/lingerie-model-young/profile.jpg', status: 'AVAILABLE', order: 6, tags: ['premium'] },
  { slug: 'office-girl', displayName: 'Office Girl', description: 'Professional by day, playful by nature.', referenceImage: '/assets/characters/office-girl/profile.jpg', status: 'AVAILABLE', order: 7, tags: ['roleplay'] },
  { slug: 'poolside-playmate', displayName: 'Poolside Playmate', description: 'Relaxed, fun-loving, and full of sunshine energy.', referenceImage: '/assets/characters/poolside-playmate/profile.jpg', status: 'AVAILABLE', order: 8, tags: ['featured'] },
  { slug: 'space-fantasy', displayName: 'Space Fantasy', description: 'An otherworldly character from the cosmos.', referenceImage: '/assets/characters/space-fantasy/profile.jpg', status: 'AVAILABLE', order: 9, tags: ['fantasy'] },
  { slug: 'vegas-showgirl', displayName: 'Vegas Showgirl', description: 'Glamorous, dazzling, and always entertaining.', referenceImage: '/assets/characters/vegas-showgirl/profile.jpg', status: 'AVAILABLE', order: 10, tags: ['featured'] },
  { slug: 'cali-girl', displayName: 'Cali Girl', description: 'Laid-back California vibes with effortless charm.', referenceImage: '/assets/characters/cali-girl/profile.jpg', status: 'AVAILABLE', order: 11, tags: ['lifestyle'] },
  { slug: 'irish-waitress', displayName: 'Irish Waitress', description: 'Witty, warm, and full of personality.', referenceImage: '/assets/characters/irish-waitress/profile.jpg', status: 'AVAILABLE', order: 12, tags: ['roleplay'] },
];

function sqlString(value: string): string {
  return `'${value.replace(/'/g, "''")}'`;
}

function main() {
  const now = new Date().toISOString();
  const statements: string[] = [];

  for (const char of OFFICIAL_CHARACTERS) {
    const id = randomUUID();
    const personalityId = randomUUID();
    statements.push(
      `INSERT INTO characters (id, slug, display_name, description, reference_image, preview_video, status, "order", tags, is_official, created_at, updated_at, voice_config, ai_config, behavior_instructions) ` +
        `VALUES (${sqlString(id)}, ${sqlString(char.slug)}, ${sqlString(char.displayName)}, ${sqlString(char.description)}, ${sqlString(char.referenceImage)}, NULL, ${sqlString(char.status)}, ${char.order}, ${sqlString(JSON.stringify(char.tags))}, true, ${sqlString(now)}, ${sqlString(now)}, NULL, NULL, NULL) ` +
        `ON CONFLICT (slug) DO UPDATE SET display_name = excluded.display_name, description = excluded.description, reference_image = excluded.reference_image, status = excluded.status, "order" = excluded."order", tags = excluded.tags, is_official = true;`
    );
    statements.push(
      `INSERT INTO character_personalities (id, character_id, personality, greeting, example_dialogue, background, traits, communication_style, tone_of_voice, interests, humor_style, emotional_style, conversation_modes, system_instructions, is_provisional, overrides, updated_by, created_at, updated_at) ` +
        `SELECT ${sqlString(personalityId)}, c.id, NULL, NULL, NULL, NULL, '[]', NULL, NULL, '[]', NULL, NULL, '[]', NULL, true, NULL, NULL, ${sqlString(now)}, ${sqlString(now)} ` +
        `FROM characters c WHERE c.slug = ${sqlString(char.slug)} ` +
        `AND NOT EXISTS (SELECT 1 FROM character_personalities cp WHERE cp.character_id = c.id);`
    );
  }

  const adminEmail = process.env.ADMIN_EMAIL ?? 'admin@cutekitty.ai';
  const adminPassword = process.env.ADMIN_PASSWORD ?? 'admin123!';
  const passwordHash = bcrypt.hashSync(adminPassword, 12);
  const adminId = randomUUID();
  const profileId = randomUUID();
  const settingsId = randomUUID();
  const subscriptionId = randomUUID();

  statements.push(
    `INSERT INTO users (id, email, password_hash, display_name, avatar_url, role, email_verified, birth_date, age_verified_at, age_verification_method, created_at, updated_at) ` +
      `SELECT ${sqlString(adminId)}, ${sqlString(adminEmail)}, ${sqlString(passwordHash)}, 'Admin', NULL, 'ADMIN', true, NULL, NULL, NULL, ${sqlString(now)}, ${sqlString(now)} ` +
      `WHERE NOT EXISTS (SELECT 1 FROM users WHERE email = ${sqlString(adminEmail)});`
  );
  statements.push(
    `INSERT INTO user_profiles (id, user_id, bio, timezone, locale, created_at, updated_at) ` +
      `SELECT ${sqlString(profileId)}, u.id, NULL, 'UTC', 'en-US', ${sqlString(now)}, ${sqlString(now)} ` +
      `FROM users u WHERE u.email = ${sqlString(adminEmail)} AND NOT EXISTS (SELECT 1 FROM user_profiles p WHERE p.user_id = u.id);`
  );
  statements.push(
    `INSERT INTO account_settings (id, user_id, email_notifications, voice_chat_enabled, memory_enabled, sound_effects, notify_subscription, notify_reminders, theme) ` +
      `SELECT ${sqlString(settingsId)}, u.id, true, false, false, false, true, false, 'dark' ` +
      `FROM users u WHERE u.email = ${sqlString(adminEmail)} AND NOT EXISTS (SELECT 1 FROM account_settings s WHERE s.user_id = u.id);`
  );
  statements.push(
    `INSERT INTO subscriptions (id, user_id, tier, status, current_period_start, current_period_end, cancel_at_period_end, stripe_subscription_id, plan_key, created_at, updated_at) ` +
      `SELECT ${sqlString(subscriptionId)}, u.id, 'ULTIMATE', 'ACTIVE', NULL, NULL, false, NULL, NULL, ${sqlString(now)}, ${sqlString(now)} ` +
      `FROM users u WHERE u.email = ${sqlString(adminEmail)} AND NOT EXISTS (SELECT 1 FROM subscriptions sub WHERE sub.user_id = u.id);`
  );

  const outPath = path.join(import.meta.dirname, 'seed.sql');
  writeFileSync(outPath, statements.join('\n\n') + '\n');
  console.log(`Wrote ${statements.length} statements to ${outPath}`);
  console.log(`\nApply to the deployed database with:\n  npx cf d1 query <database-name> --sql "$(cat prisma/seed.sql)"\n(or paste prisma/seed.sql into the D1 console in the Cloudflare dashboard)\n\nFor local dev D1 (vite dev/preview), apply it with any SQLite tool directly against the Miniflare-backed file under .cloudflare/state/v3/d1/ — cf d1 query --local does not support this.`);
  console.log(`\nAdmin login: ${adminEmail} / ${adminPassword}`);
}

main();
