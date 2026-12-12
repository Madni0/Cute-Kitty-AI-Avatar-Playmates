// POST /api/user/age — a signed-in user (e.g. an account without a stored date of birth) declares it.
// SELF-DECLARED. A user who has ever declared an under-18 date stays locked out; it cannot be changed.

import { NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { successResponse, handleApiError } from '@/lib/api-helpers';
import { readJson } from '@/lib/api-input';
import { enforceRateLimit } from '@/lib/rate-limit';
import { ApiError } from '@/lib/api-error';
import { checkBirthDate, computeAge, MIN_AGE } from '@/lib/age';
import { setAgeBlockCookie, setAgeOkCookie } from '@/lib/age-cookies';

const schema = z.object({ birthDate: z.string().min(1) }).strict();

export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth();
    enforceRateLimit(`age:user:${user.id}`, 10, 60 * 60_000);

    const row = await prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { birthDate: true, ageVerifiedAt: true } });
    if (row.ageVerifiedAt) return successResponse({ confirmed: true }, 'Age already confirmed.');
    if (row.birthDate && computeAge(row.birthDate) < MIN_AGE) {
      throw new ApiError('AGE_RESTRICTED', 'This account is not eligible for adult-oriented features.', 403);
    }

    const parsed = schema.safeParse(await readJson(request));
    if (!parsed.success) throw new ApiError('VALIDATION_ERROR', 'Enter your date of birth.', 400);

    const r = checkBirthDate(parsed.data.birthDate);
    if (!r.ok) {
      if (r.reason === 'under_age') {
        // Remember the under-age declaration so it cannot simply be retyped.
        const dob = parsed.data.birthDate.split('-').map(Number);
        await prisma.user.update({ where: { id: user.id }, data: { birthDate: new Date(Date.UTC(dob[0], dob[1] - 1, dob[2])) } });
        await setAgeBlockCookie();
        throw new ApiError('AGE_RESTRICTED', 'You must be 18 or older to use adult-oriented features.', 403);
      }
      throw new ApiError('VALIDATION_ERROR', 'Enter a valid date of birth.', 400);
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { birthDate: r.date, ageVerifiedAt: new Date(), ageVerificationMethod: 'self_declared' },
    });
    await setAgeOkCookie();
    return successResponse({ confirmed: true }, 'Age confirmed.');
  } catch (err) {
    return handleApiError(err);
  }
}
