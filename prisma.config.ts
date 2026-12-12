// =============================================================
// Prisma Configuration — Prisma 7
// =============================================================
// DATABASE_URL is read from the environment (never committed).
// `prisma migrate deploy` applies prisma/migrations to that database.

import path from 'node:path';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: path.join(import.meta.dirname, 'prisma', 'schema.prisma'),
  datasource: { url: process.env.DATABASE_URL ?? '' },
  migrations: { path: path.join(import.meta.dirname, 'prisma', 'migrations') },
});
