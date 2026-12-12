// =============================================================
// Prisma Client — Prisma 7 with D1 Adapter, running on Cloudflare Workers
// =============================================================
// Database: Cloudflare D1 (SQLite), bound as DB. The D1 binding is only reachable from inside a
// Worker, so this client is only usable in the deployed app (or `vite dev`/`vite preview`, where the
// Cloudflare Vite plugin provides a local D1), never from a plain Node script — see prisma/seed.ts and
// CLOUDFLARE_DEPLOY.md for how schema/seed data reach the real (remote) D1 database instead.

import { PrismaClient } from '@/generated/prisma/client';
import { PrismaD1 } from '@prisma/adapter-d1';
import { d1Database } from '@/lib/cf-env';

function createPrismaClient() {
  const adapter = new PrismaD1(d1Database());
  return new PrismaClient({ adapter });
}

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

/** Created on first use (the D1 binding is only readable once the Worker is running). */
function getPrisma(): PrismaClient {
  if (!globalForPrisma.prisma) globalForPrisma.prisma = createPrismaClient();
  return globalForPrisma.prisma;
}

export const prisma: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    const client = getPrisma();
    const value = Reflect.get(client, prop, client);
    return typeof value === 'function' ? value.bind(client) : value;
  },
});
