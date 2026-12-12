// POST /api/auth/reset-password — consume a single-use token, set a new password, revoke every session.

import { NextRequest } from 'next/server';
import { prisma } from '@/lib/db';
import { hashPassword, consumeVerificationToken } from '@/lib/auth';
import { resetPasswordSchema } from '@/lib/validations';
import { successResponse, errorResponse, handleApiError } from '@/lib/api-helpers';
import { readJson, clientIp } from '@/lib/api-input';
import { enforceRateLimit } from '@/lib/rate-limit';

export async function POST(request: NextRequest) {
  try {
    enforceRateLimit(`auth:reset:${clientIp(request)}`, 10, 15 * 60_000);
    const { token, password } = resetPasswordSchema.parse(await readJson(request));

    const userId = await consumeVerificationToken(token, 'password_reset');
    if (!userId) return errorResponse('Invalid or expired reset link', 400);

    await prisma.user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(password) } });
    // Anyone who held a session (including an attacker) is signed out.
    await prisma.session.deleteMany({ where: { userId } });

    return successResponse(undefined, 'Password reset successfully. Please log in.');
  } catch (err) {
    return handleApiError(err);
  }
}
