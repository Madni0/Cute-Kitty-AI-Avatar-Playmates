// Test-only Prisma config pointing at the throwaway database (DATABASE_URL).
import path from 'node:path';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: path.join(process.cwd(), 'prisma', 'schema.prisma'),
  datasource: { url: process.env.DATABASE_URL ?? '' },
  migrations: { path: path.join(process.cwd(), 'prisma', 'migrations') },
});
