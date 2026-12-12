// POST /api/auth/register — create an account, send a verification email, start a session.
// Requires a self-declared date of birth (18+) and acceptance of the terms. Rate-limited.

import { NextRequest } from 'next/server';
import { prisma } from '@/lib/db';
import { hashPassword, createSession, createVerificationToken } from '@/lib/auth';
import { registerSchema } from '@/lib/validations';
import { successResponse, handleApiError } from '@/lib/api-helpers';
import { readJson, clientIp } from '@/lib/api-input';
import { enforceRateLimit } from '@/lib/rate-limit';
import { ApiError } from '@/lib/api-error';
import { checkBirthDate } from '@/lib/age';
import { hasAgeBlockCookie, setAgeBlockCookie, setAgeOkCookie } from '@/lib/age-cookies';
import { isEmailConfigured, sendVerificationEmail } from '@/services/email';

export async function POST(request: NextRequest) {
  try {
    enforceRateLimit(`auth:register:${clientIp(request)}`, 15, 15 * 60_000);

    if (await hasAgeBlockCookie()) {
      throw new ApiError('AGE_RESTRICTED', 'You must be 18 or older to create an account.', 403);
    }

    const input = registerSchema.parse(await readJson(request));

    const dob = checkBirthDate(input.birthDate);
    if (!dob.ok) {
      if (dob.reason === 'under_age') {
        await setAgeBlockCookie();
        throw new ApiError('AGE_RESTRICTED', 'You must be 18 or older to create an account.', 403);
      }
      throw new ApiError('VALIDATION_ERROR', 'Enter a valid date of birth.', 400);
    }

    const existing = await prisma.user.findUnique({ where: { email: input.email } });
    if (existing) {
      // Same response shape as success so the form cannot be used to discover registered emails.
      return successResponse(
        { emailSent: false, emailConfigured: isEmailConfigured() },
        'If this email is available, a verification email will be sent.'
      );
    }

    const user = await prisma.user.create({
      data: {
        email: input.email,
        passwordHash: await hashPassword(input.password),
        displayName: input.displayName,
        birthDate: dob.date,
        ageVerifiedAt: new Date(),
        ageVerificationMethod: 'self_declared',
        profile: { create: {} },
        settings: { create: {} },
        subscription: { create: { tier: 'FREE', status: 'ACTIVE' } },
      },
    });

    let emailSent = false;
    if (isEmailConfigured()) {
      try {
        await sendVerificationEmail(user.email, await createVerificationToken(user.id, 'email_verification'));
        emailSent = true;
      } catch (err) {
        console.error('[auth] verification email failed:', (err as Error).message);
      }
    }

    await createSession(user.id);
    await setAgeOkCookie();

    return successResponse(
      { userId: user.id, emailSent, emailConfigured: isEmailConfigured() },
      emailSent
        ? 'Account created. Check your email to verify your address.'
        : 'Account created, but the verification email could not be sent.',
      201
    );
  } catch (err) {
    return handleApiError(err);
  }
}
