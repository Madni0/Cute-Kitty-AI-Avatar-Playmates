// GET /api/auth/me — current user plus what the UI needs to explain access (email / age).

import { getCurrentUser } from '@/lib/auth';
import { successResponse, errorResponse, handleApiError } from '@/lib/api-helpers';
import { isEmailVerificationEnforced } from '@/services/email';
import { ageVerificationMode } from '@/lib/age';

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return errorResponse('Not authenticated', 401);

    const { ageVerifiedAt, ageVerificationMethod, ...rest } = user;
    return successResponse({
      user: {
        ...rest,
        ageConfirmed: Boolean(ageVerifiedAt),
        ageVerificationMethod,
        emailVerificationRequired: isEmailVerificationEnforced(),
        ageVerificationMode: ageVerificationMode(),
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
