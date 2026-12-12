// POST /api/auth/forgot-password — always answers the same way (no account enumeration).
// If the account exists and email is configured, a reset link is emailed.

import { NextRequest } from 'next/server';
import { prisma } from '@/lib/db';
import { createVerificationToken } from '@/lib/auth';
import { forgotPasswordSchema } from '@/lib/validations';
import { successResponse, handleApiError } from '@/lib/api-helpers';
import { readJson, clientIp } from '@/lib/api-input';
import { enforceRateLimit } from '@/lib/rate-limit';
import { isEmailConfigured, sendPasswordResetEmail } from '@/services/email';

export async function POST(request: NextRequest) {
  try {
    enforceRateLimit(`auth:forgot:ip:${clientIp(request)}`, 10, 15 * 60_000);
    const { email } = forgotPasswordSchema.parse(await readJson(request));
    enforceRateLimit(`auth:forgot:email:${email}`, 3, 60 * 60_000);

    const user = await prisma.user.findUnique({ where: { email } });
    if (user && isEmailConfigured()) {
      try {
        await sendPasswordResetEmail(user.email, await createVerificationToken(user.id, 'password_reset'));
      } catch (err) {
        console.error('[auth] password reset email failed:', (err as Error).message);
      }
    }

    return successResponse(
      { emailConfigured: isEmailConfigured() },
      'If an account exists with this email, a password reset link has been sent.'
    );
  } catch (err) {
    return handleApiError(err);
  }
}
