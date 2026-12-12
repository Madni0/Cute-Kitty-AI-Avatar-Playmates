import bcrypt from 'bcryptjs';
import { prisma, resetDb } from './helpers.mts';
await resetDb();
const hash = await bcrypt.hash('TestPass-12345', 10);
await prisma.user.create({ data: { email: 'ui-check@example.test', passwordHash: hash, emailVerified: true, displayName: 'UI Check', role: 'USER' } });
console.log('seeded ui-check@example.test');
await prisma.$disconnect();
