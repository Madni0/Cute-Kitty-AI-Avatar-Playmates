// =============================================================
// Cloudflare bindings (R2 bucket, D1 database).
// Only used on Cloudflare Workers. Secrets and plain vars are still read through process.env
// (nodejs_compat populates process.env from the Worker's vars and secrets).
// =============================================================

import { env } from 'cloudflare:workers';

export interface CloudflareBindings {
  /** R2 bucket for uploaded media (admin) and profile pictures. */
  UPLOADS?: R2Bucket;
  /** D1 database (see cloudflare.config.ts). */
  DB?: D1Database;
  /** Static assets of this Worker. */
  ASSETS?: Fetcher;
}

export function cfEnv(): CloudflareBindings {
  return env as unknown as CloudflareBindings;
}

export function uploadsBucket(): R2Bucket {
  const bucket = cfEnv().UPLOADS;
  if (!bucket) throw new Error('R2 bucket binding UPLOADS is not configured (see cloudflare.config.ts).');
  return bucket;
}

export function d1Database(): D1Database {
  const db = cfEnv().DB;
  if (!db) throw new Error('D1 binding DB is not configured (see cloudflare.config.ts).');
  return db;
}
