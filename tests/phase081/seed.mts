// Seeds the throwaway test database: 12 official characters + one admin account.
// Usage: DATABASE_URL=... npx tsx tests/phase081/seed.mts
import bcrypt from 'bcryptjs';
import { prisma, resetDb } from '../phase07/helpers.mts';

export const ADMIN = { email: 'admin@ck.test', password: 'AdminPass123!' };

await resetDb();
await prisma.user.create({
  data: {
    email: ADMIN.email,
    passwordHash: await bcrypt.hash(ADMIN.password, 10),
    role: 'ADMIN',
    displayName: 'Admin',
    emailVerified: true,
    ageVerifiedAt: new Date(),
    ageVerificationMethod: 'self_declared',
    profile: { create: {} },
    settings: { create: {} },
    subscription: { create: { tier: 'FREE', status: 'ACTIVE' } },
  },
});
console.log('SEEDED');
await prisma.$disconnect();
