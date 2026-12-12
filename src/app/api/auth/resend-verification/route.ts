// POST /api/auth/resend-verification — signed-in users can request another verification email.

import { requireAuth, createVerificationToken } from '@/lib/auth';
import { successResponse, handleApiError } from '@/lib/api-helpers';
import { enforceRateLimit } from '@/lib/rate-limit';
import { ApiError } from '@/lib/api-error';
import { isEmailConfigured, sendVerificationEmail } from '@/services/email';

export async function POST() {
  try {
    const user = await requireAuth();
    enforceRateLimit(`auth:resend:${user.id}`, 3, 60 * 60_000);
    if (user.emailVerified) return successResponse({ alreadyVerified: true }, 'Email already verified.');
    if (!isEmailConfigured()) {
      throw new ApiError('EMAIL_NOT_CONFIGURED', 'Email delivery is not configured on this server.', 503);
    }
    try {
      await sendVerificationEmail(user.email, await createVerificationToken(user.id, 'email_verification'));
    } catch (err) {
      console.error('[auth] resend verification failed:', (err as Error).message);
      throw new ApiError('EMAIL_NOT_CONFIGURED', 'The verification email could not be sent. Try again later.', 502);
    }
    return successResponse({ alreadyVerified: false }, 'Verification email sent.');
  } catch (err) {
    return handleApiError(err);
  }
}
