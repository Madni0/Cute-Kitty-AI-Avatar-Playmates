// POST /api/auth/login — email + password. Rate-limited per IP and per email. Constant-ish timing for unknown users.

import { NextRequest } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/db';
import { verifyPassword, createSession } from '@/lib/auth';
import { loginSchema } from '@/lib/validations';
import { successResponse, errorResponse, handleApiError } from '@/lib/api-helpers';
import { readJson, clientIp } from '@/lib/api-input';
import { enforceRateLimit } from '@/lib/rate-limit';
import { setAgeOkCookie } from '@/lib/age-cookies';

// Compared against when the email does not exist so response time does not reveal registered emails.
// Computed lazily (on first request) rather than at module load: Cloudflare Workers run top-level
// module code outside request scope, where crypto.getRandomValues() is not available.
let dummyHash: string | undefined;
function getDummyHash(): string {
  if (!dummyHash) dummyHash = bcrypt.hashSync('not-a-real-password', 12);
  return dummyHash;
}

export async function POST(request: NextRequest) {
  try {
    enforceRateLimit(`auth:login:ip:${clientIp(request)}`, 30, 60_000);
    const { email, password } = loginSchema.parse(await readJson(request));
    enforceRateLimit(`auth:login:email:${email}`, 8, 10 * 60_000);

    const user = await prisma.user.findUnique({ where: { email } });
    const valid = await verifyPassword(password, user?.passwordHash ?? getDummyHash());
    if (!user || !valid) return errorResponse('Invalid email or password', 401);

    await createSession(user.id);
    if (user.ageVerifiedAt) await setAgeOkCookie();

    return successResponse(
      {
        user: {
          id: user.id,
          email: user.email,
          displayName: user.displayName,
          role: user.role,
          emailVerified: user.emailVerified,
          ageConfirmed: Boolean(user.ageVerifiedAt),
        },
      },
      'Logged in successfully'
    );
  } catch (err) {
    return handleApiError(err);
  }
}
