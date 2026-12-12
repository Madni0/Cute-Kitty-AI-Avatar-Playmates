// =============================================================
// Prisma Client — Prisma 7 with PG Adapter, running on Cloudflare Workers
// =============================================================
// Connection string: the Hyperdrive binding when one is configured, otherwise DATABASE_URL.
// Workers cannot reuse a socket opened by another request, so every pooled connection is used once
// (maxUses: 1) and closed. With Hyperdrive this is cheap: Hyperdrive keeps the real pool to Postgres.

import { PrismaClient } from '@/generated/prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { cfEnv } from '@/lib/cf-env';

function connectionString(): string {
  return cfEnv().HYPERDRIVE?.connectionString ?? process.env.DATABASE_URL ?? '';
}

function createPrismaClient() {
  const adapter = new PrismaPg({ connectionString: connectionString(), maxUses: 1, idleTimeoutMillis: 1 });
  return new PrismaClient({ adapter });
}

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

/** Created on first use (bindings are only readable once the Worker is running). */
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
