// =============================================================
// Database Seed Script — Prisma 7
// =============================================================
// Seeds the 12 official characters into the database.
// Run with: npx prisma db seed
// =============================================================

import { PrismaClient } from '../src/generated/prisma-node/client';
import { PrismaPg } from '@prisma/adapter-pg';

const connectionString = process.env.DATABASE_URL ?? '';
const adapter = new PrismaPg(connectionString);
const prisma = new PrismaClient({ adapter });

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
  {
    slug: 'cute-kitty',
    displayName: 'Cute Kitty',
    description: 'The signature character of the platform.',
    referenceImage: '/assets/characters/cute-kitty/profile.jpg',
    status: 'AVAILABLE',
    order: 1,
    tags: ['featured', 'signature'],
  },
  {
    slug: 'date-mate',
    displayName: 'Date Mate',
    description: 'Your ideal companion for a memorable evening.',
    referenceImage: '/assets/characters/date-mate/profile.jpg',
    status: 'AVAILABLE',
    order: 2,
    tags: ['featured'],
  },
  {
    slug: 'fairy-roleplay',
    displayName: 'Fairy Roleplay',
    description: 'An enchanting fantasy character with magical charm.',
    referenceImage: '/assets/characters/fairy-roleplay/profile.jpg',
    status: 'AVAILABLE',
    order: 3,
    tags: ['fantasy'],
  },
  {
    slug: 'girlfriend',
    displayName: 'Girlfriend',
    description: 'A warm and caring companion experience.',
    referenceImage: '/assets/characters/girlfriend/profile.jpg',
    status: 'AVAILABLE',
    order: 4,
    tags: ['featured'],
  },
  {
    slug: 'lingerie-model-mature',
    displayName: 'Lingerie Model – Mature',
    description: 'A sophisticated and confident character.',
    referenceImage: '/assets/characters/lingerie-model-mature/profile.jpg',
    status: 'AVAILABLE',
    order: 5,
    tags: ['premium'],
  },
  {
    slug: 'lingerie-model-young',
    displayName: 'Lingerie Model – Young',
    description: 'A vibrant and fashionable character.',
    referenceImage: '/assets/characters/lingerie-model-young/profile.jpg',
    status: 'AVAILABLE',
    order: 6,
    tags: ['premium'],
  },
  {
    slug: 'office-girl',
    displayName: 'Office Girl',
    description: 'Professional by day, playful by nature.',
    referenceImage: '/assets/characters/office-girl/profile.jpg',
    status: 'AVAILABLE',
    order: 7,
    tags: ['roleplay'],
  },
  {
    slug: 'poolside-playmate',
    displayName: 'Poolside Playmate',
    description: 'Relaxed, fun-loving, and full of sunshine energy.',
    referenceImage: '/assets/characters/poolside-playmate/profile.jpg',
    status: 'AVAILABLE',
    order: 8,
    tags: ['featured'],
  },
  {
    slug: 'space-fantasy',
    displayName: 'Space Fantasy',
    description: 'An otherworldly character from the cosmos.',
    referenceImage: '/assets/characters/space-fantasy/profile.jpg',
    status: 'AVAILABLE',
    order: 9,
    tags: ['fantasy'],
  },
  {
    slug: 'vegas-showgirl',
    displayName: 'Vegas Showgirl',
    description: 'Glamorous, dazzling, and always entertaining.',
    referenceImage: '/assets/characters/vegas-showgirl/profile.jpg',
    status: 'AVAILABLE',
    order: 10,
    tags: ['featured'],
  },
  {
    slug: 'cali-girl',
    displayName: 'Cali Girl',
    description: 'Laid-back California vibes with effortless charm.',
    referenceImage: '/assets/characters/cali-girl/profile.jpg',
    status: 'AVAILABLE',
    order: 11,
    tags: ['lifestyle'],
  },
  {
    slug: 'irish-waitress',
    displayName: 'Irish Waitress',
    description: 'Witty, warm, and full of personality.',
    referenceImage: '/assets/characters/irish-waitress/profile.jpg',
    status: 'AVAILABLE',
    order: 12,
    tags: ['roleplay'],
  },
];

async function main() {
  console.log('🌱 Seeding database...\n');

  // Upsert official characters
  for (const char of OFFICIAL_CHARACTERS) {
    const character = await prisma.character.upsert({
      where: { slug: char.slug },
      update: {
        displayName: char.displayName,
        description: char.description,
        referenceImage: char.referenceImage,
        status: char.status,
        order: char.order,
        tags: char.tags,
        isOfficial: true,
      },
      create: {
        ...char,
        isOfficial: true,
        personality: {
          create: {},
        },
      },
    });

    console.log(`  ✓ ${character.displayName} (${character.slug})`);
  }

  console.log(`\n✅ Seeded ${OFFICIAL_CHARACTERS.length} official characters.`);

  // Create default admin user if it doesn't exist
  const adminEmail = process.env.ADMIN_EMAIL ?? 'admin@cutekitty.ai';
  const existingAdmin = await prisma.user.findUnique({
    where: { email: adminEmail },
  });

  if (!existingAdmin) {
    const bcrypt = await import('bcryptjs');
    const passwordHash = await bcrypt.hash(
      process.env.ADMIN_PASSWORD ?? 'admin123!',
      12
    );

    const admin = await prisma.user.create({
      data: {
        email: adminEmail,
        passwordHash,
        displayName: 'Admin',
        role: 'ADMIN',
        emailVerified: true,
        profile: { create: {} },
        settings: { create: {} },
        subscription: { create: { tier: 'ULTIMATE', status: 'ACTIVE' } },
      },
    });

    console.log(`\n👤 Created admin user: ${admin.email}`);
    console.log('   ⚠️  Change the default password after first login!');
  } else {
    console.log(`\n👤 Admin user already exists: ${adminEmail}`);
  }
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
