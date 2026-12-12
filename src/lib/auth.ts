// =============================================================
// Auth Utilities — Password Hashing, JWT, Session Management
// =============================================================

import bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'node:crypto';
import { SignJWT, jwtVerify, type JWTPayload } from 'jose';
import { cookies } from 'next/headers';
import { prisma } from './db';
import type { UserRole } from '@/generated/prisma/client';

// ----- Configuration -----

/** AUTH_SECRET is mandatory in production; the development fallback must never reach a real deployment. */
function getAuthSecret(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('AUTH_SECRET must be set in production.');
    }
    return new TextEncoder().encode('dev-secret-change-in-production');
  }
  return new TextEncoder().encode(secret);
}

const SESSION_COOKIE_NAME = 'ck_session';
const SESSION_DURATION_DAYS = 30;

export interface SessionUser {
  id: string;
  email: string;
  displayName: string | null;
  avatarUrl: string | null;
  role: UserRole;
  emailVerified: boolean;
  ageVerifiedAt: Date | null;
  ageVerificationMethod: string | null;
}

interface SessionPayload extends JWTPayload {
  sessionId: string;
  userId: string;
}

// ----- Password Hashing -----

const SALT_ROUNDS = 12;

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS);
}

export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

// ----- JWT Token Management -----

export async function createSessionToken(
  sessionId: string,
  userId: string
): Promise<string> {
  return new SignJWT({ sessionId, userId } satisfies SessionPayload)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DURATION_DAYS}d`)
    .sign(getAuthSecret());
}

export async function verifySessionToken(
  token: string
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getAuthSecret());
    return payload as SessionPayload;
  } catch {
    return null;
  }
}

// ----- Session Management -----

export async function createSession(userId: string): Promise<string> {
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + SESSION_DURATION_DAYS);

  const session = await prisma.session.create({
    data: {
      userId,
      token: crypto.randomUUID(),
      expiresAt,
    },
  });

  const jwt = await createSessionToken(session.id, userId);

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, jwt, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_DURATION_DAYS * 24 * 60 * 60,
  });

  return jwt;
}

export async function destroySession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (token) {
    const payload = await verifySessionToken(token);
    if (payload?.sessionId) {
      await prisma.session
        .delete({ where: { id: payload.sessionId } })
        .catch(() => {
          // Session may already be deleted
        });
    }
  }

  cookieStore.delete(SESSION_COOKIE_NAME);
}

/** Id of the Session row behind the current cookie (used to keep this session when revoking the others). */
export async function getCurrentSessionId(): Promise<string | null> {
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return (await verifySessionToken(token))?.sessionId ?? null;
}

// ----- Get Current User -----

export async function getCurrentUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (!token) return null;

  const payload = await verifySessionToken(token);
  if (!payload?.sessionId || !payload?.userId) return null;

  // Verify session exists and hasn't expired
  const session = await prisma.session.findUnique({
    where: { id: payload.sessionId },
  });

  if (!session || session.expiresAt < new Date()) {
    // Clean up expired session
    if (session) {
      await prisma.session
        .delete({ where: { id: session.id } })
        .catch(() => {});
    }
    return null;
  }

  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    select: {
      id: true,
      email: true,
      displayName: true,
      avatarUrl: true,
      role: true,
      emailVerified: true,
      ageVerifiedAt: true,
      ageVerificationMethod: true,
    },
  });

  return user;
}

// ----- Authorization Helpers -----

export async function requireAuth(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) {
    throw new AuthError('Authentication required', 401);
  }
  return user;
}

export async function requireAdmin(): Promise<SessionUser> {
  const user = await requireAuth();
  if (user.role !== 'ADMIN') {
    throw new AuthError('Administrator access required', 403);
  }
  return user;
}

export async function requirePremium(): Promise<SessionUser> {
  const user = await requireAuth();
  if (user.role !== 'PREMIUM' && user.role !== 'ADMIN') {
    throw new AuthError('Premium subscription required', 403);
  }
  return user;
}

// ----- Auth Error -----

export class AuthError extends Error {
  constructor(
    message: string,
    public statusCode: number = 401
  ) {
    super(message);
    this.name = 'AuthError';
  }
}

// ----- Verification Tokens -----
// The raw token is only ever sent to the user (by email). The database stores its SHA-256 hash, so a
// database leak does not expose usable reset/verification links. Tokens are single-use and expire.

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export async function createVerificationToken(
  userId: string,
  type: 'email_verification' | 'password_reset'
): Promise<string> {
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date();
  expiresAt.setHours(expiresAt.getHours() + (type === 'email_verification' ? 24 : 1));

  // A new request invalidates earlier unused tokens of the same kind.
  await prisma.verificationToken.deleteMany({ where: { userId, type, usedAt: null } });
  await prisma.verificationToken.create({
    data: { userId, token: hashToken(token), type, expiresAt },
  });

  return token;
}

export async function consumeVerificationToken(
  token: string,
  type: 'email_verification' | 'password_reset'
): Promise<string | null> {
  if (typeof token !== 'string' || token.length < 20 || token.length > 200) return null;
  const hashed = hashToken(token);
  const record = await prisma.verificationToken.findUnique({ where: { token: hashed } });
  if (!record || record.type !== type) return null;

  // Atomic single use: only one concurrent caller can flip usedAt from null.
  const r = await prisma.verificationToken.updateMany({
    where: { id: record.id, usedAt: null, expiresAt: { gt: new Date() } },
    data: { usedAt: new Date() },
  });
  return r.count === 1 ? record.userId : null;
}
