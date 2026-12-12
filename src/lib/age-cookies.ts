// =============================================================
// src/lib/age-cookies.ts
// Cookies used by the site-wide age gate. These are UX conveniences: the server never trusts
// them for access to AI features (that is decided from the user's stored age declaration).
// =============================================================

import { cookies } from 'next/headers';
import { AGE_BLOCK_COOKIE, AGE_OK_COOKIE } from './age';

const base = {
  path: '/',
  sameSite: 'lax' as const,
  secure: process.env.NODE_ENV === 'production',
  // Readable by the gate component so it can hide itself. Not a security boundary.
  httpOnly: false,
};

export async function setAgeOkCookie(): Promise<void> {
  (await cookies()).set(AGE_OK_COOKIE, '1', { ...base, maxAge: 30 * 24 * 3600 });
}

export async function setAgeBlockCookie(): Promise<void> {
  (await cookies()).set(AGE_BLOCK_COOKIE, '1', { ...base, maxAge: 24 * 3600 });
}

export async function hasAgeBlockCookie(): Promise<boolean> {
  return Boolean((await cookies()).get(AGE_BLOCK_COOKIE));
}
