// POST /api/auth/verify-email — consume a single-use verification token.

import { NextRequest } from 'next/server';
import { prisma } from '@/lib/db';
import { consumeVerificationToken } from '@/lib/auth';
import { verifyEmailSchema } from '@/lib/validations';
import { successResponse, errorResponse, handleApiError } from '@/lib/api-helpers';
import { readJson, clientIp } from '@/lib/api-input';
import { enforceRateLimit } from '@/lib/rate-limit';

export async function POST(request: NextRequest) {
  try {
    enforceRateLimit(`auth:verify:${clientIp(request)}`, 20, 15 * 60_000);
    const { token } = verifyEmailSchema.parse(await readJson(request));

    const userId = await consumeVerificationToken(token, 'email_verification');
    if (!userId) return errorResponse('Invalid or expired verification link', 400);

    await prisma.user.update({ where: { id: userId }, data: { emailVerified: true } });
    return successResponse(undefined, 'Email verified successfully.');
  } catch (err) {
    return handleApiError(err);
  }
}
