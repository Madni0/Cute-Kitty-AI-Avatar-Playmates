// =============================================================
// Cloudflare bindings (R2 bucket, optional Hyperdrive).
// Only used on Cloudflare Workers. Secrets and plain vars are still read through process.env
// (nodejs_compat populates process.env from the Worker's vars and secrets).
// =============================================================

import { env } from 'cloudflare:workers';

export interface CloudflareBindings {
  /** R2 bucket for uploaded media (admin) and profile pictures. */
  UPLOADS?: R2Bucket;
  /** Optional Hyperdrive config in front of PostgreSQL. When missing, DATABASE_URL is used directly. */
  HYPERDRIVE?: Hyperdrive;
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
