import { prisma } from './helpers.mts';
const mode = process.argv[2];
if (mode === 'drop') {
  await prisma.$executeRawUnsafe('DROP INDEX "avatar_sessions_one_active_per_user"');
  console.log('index dropped');
} else {
  await prisma.$executeRawUnsafe('DELETE FROM avatar_sessions');
  await prisma.$executeRawUnsafe(`CREATE UNIQUE INDEX "avatar_sessions_one_active_per_user" ON "avatar_sessions" ("user_id") WHERE "status" = 'active'`);
  console.log('index restored');
}
await prisma.$disconnect();
