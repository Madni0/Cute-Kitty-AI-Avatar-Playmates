// POST /api/age/declare — site-wide age gate (anonymous visitors). SELF-DECLARED.
// Sets a convenience cookie so the gate stops showing. Under-18 sets a 24h block cookie.
// This is NOT verification and does not grant access to AI features by itself.

import { NextRequest } from 'next/server';
import { z } from 'zod';
import { successResponse, handleApiError } from '@/lib/api-helpers';
import { readJson, clientIp } from '@/lib/api-input';
import { enforceRateLimit } from '@/lib/rate-limit';
import { ApiError } from '@/lib/api-error';
import { checkBirthDate } from '@/lib/age';
import { hasAgeBlockCookie, setAgeBlockCookie, setAgeOkCookie } from '@/lib/age-cookies';

const schema = z.object({ birthDate: z.string().min(1) }).strict();

export async function POST(request: NextRequest) {
  try {
    enforceRateLimit(`age:declare:${clientIp(request)}`, 20, 15 * 60_000);
    if (await hasAgeBlockCookie()) {
      throw new ApiError('AGE_RESTRICTED', 'This site is for adults (18+).', 403);
    }
    const parsed = schema.safeParse(await readJson(request));
    if (!parsed.success) throw new ApiError('VALIDATION_ERROR', 'Enter your date of birth.', 400);

    const r = checkBirthDate(parsed.data.birthDate);
    if (!r.ok) {
      if (r.reason === 'under_age') {
        await setAgeBlockCookie();
        throw new ApiError('AGE_RESTRICTED', 'This site is for adults (18+).', 403);
      }
      throw new ApiError('VALIDATION_ERROR', 'Enter a valid date of birth.', 400);
    }
    await setAgeOkCookie();
    return successResponse({ confirmed: true }, 'Thanks.');
  } catch (err) {
    return handleApiError(err);
  }
}
