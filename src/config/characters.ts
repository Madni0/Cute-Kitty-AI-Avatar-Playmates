// =============================================================
// Official Character Registry
// =============================================================
// This is the single source of truth for all twelve official
// characters. Personalities, voice configs, and AI configs are
// intentionally left empty — they will be populated once the
// creative direction is finalized.
// =============================================================

import type { Character, CharacterSlug } from '@/types/character';

/** Image path builder — all 12 official characters have profile.jpg */
const characterImage = (slug: CharacterSlug): string =>
  `/assets/characters/${slug}/profile.jpg`;

/** All twelve official characters */
export const OFFICIAL_CHARACTERS: Character[] = [
  {
    slug: 'cute-kitty',
    displayName: 'Cute Kitty',
    description: 'The signature character of the platform.',
    referenceImage: characterImage('cute-kitty'),
    status: 'available',
    order: 1,
    tags: ['featured', 'signature'],
  },
  {
    slug: 'date-mate',
    displayName: 'Date Mate',
    description: 'Your ideal companion for a memorable evening.',
    referenceImage: characterImage('date-mate'),
    status: 'available',
    order: 2,
    tags: ['featured'],
  },
  {
    slug: 'fairy-roleplay',
    displayName: 'Fairy Roleplay',
    description: 'An enchanting fantasy character with magical charm.',
    referenceImage: characterImage('fairy-roleplay'),
    status: 'available',
    order: 3,
    tags: ['fantasy'],
  },
  {
    slug: 'girlfriend',
    displayName: 'Girlfriend',
    description: 'A warm and caring companion experience.',
    referenceImage: characterImage('girlfriend'),
    status: 'available',
    order: 4,
    tags: ['featured'],
  },
  {
    slug: 'lingerie-model-mature',
    displayName: 'Lingerie Model – Mature',
    description: 'A sophisticated and confident character.',
    referenceImage: characterImage('lingerie-model-mature'),
    status: 'available',
    order: 5,
    tags: ['premium'],
  },
  {
    slug: 'lingerie-model-young',
    displayName: 'Lingerie Model – Young',
    description: 'A vibrant and fashionable character.',
    referenceImage: characterImage('lingerie-model-young'),
    status: 'available',
    order: 6,
    tags: ['premium'],
  },
  {
    slug: 'office-girl',
    displayName: 'Office Girl',
    description: 'Professional by day, playful by nature.',
    referenceImage: characterImage('office-girl'),
    status: 'available',
    order: 7,
    tags: ['roleplay'],
  },
  {
    slug: 'poolside-playmate',
    displayName: 'Poolside Playmate',
    description: 'Relaxed, fun-loving, and full of sunshine energy.',
    referenceImage: characterImage('poolside-playmate'),
    status: 'available',
    order: 8,
    tags: ['featured'],
  },
  {
    slug: 'space-fantasy',
    displayName: 'Space Fantasy',
    description: 'An otherworldly character from the cosmos.',
    referenceImage: characterImage('space-fantasy'),
    status: 'available',
    order: 9,
    tags: ['fantasy'],
  },
  {
    slug: 'vegas-showgirl',
    displayName: 'Vegas Showgirl',
    description: 'Glamorous, dazzling, and always entertaining.',
    referenceImage: characterImage('vegas-showgirl'),
    status: 'available',
    order: 10,
    tags: ['featured'],
  },
  {
    slug: 'cali-girl',
    displayName: 'Cali Girl',
    description: 'Laid-back California vibes with effortless charm.',
    referenceImage: characterImage('cali-girl'),
    status: 'available',
    order: 11,
    tags: ['lifestyle'],
  },
  {
    slug: 'irish-waitress',
    displayName: 'Irish Waitress',
    description: 'Witty, warm, and full of personality.',
    referenceImage: characterImage('irish-waitress'),
    status: 'available',
    order: 12,
    tags: ['roleplay'],
  },
];

/** Look up a character by slug */
export function getCharacterBySlug(slug: string): Character | undefined {
  return OFFICIAL_CHARACTERS.find((c) => c.slug === slug);
}

/** Get characters filtered by status */
export function getCharactersByStatus(status: Character['status']): Character[] {
  return OFFICIAL_CHARACTERS.filter((c) => c.status === status);
}

/** Get characters filtered by tag */
export function getCharactersByTag(tag: string): Character[] {
  return OFFICIAL_CHARACTERS.filter((c) => c.tags?.includes(tag));
}

/** All character slugs */
export const CHARACTER_SLUGS: CharacterSlug[] = OFFICIAL_CHARACTERS.map(
  (c) => c.slug
) as CharacterSlug[];
