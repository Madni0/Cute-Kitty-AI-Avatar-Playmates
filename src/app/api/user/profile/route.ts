// GET/PATCH /api/user/profile — the signed-in user's own profile (never another user's).
import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { updateProfileSchema } from '@/lib/validations';
import { successResponse, handleApiError } from '@/lib/api-helpers';
import { readJson } from '@/lib/api-input';
import { enforceRateLimit } from '@/lib/rate-limit';
import { getProfile, updateProfile } from '@/services/account';

export async function GET() {
  try {
    const user = await requireAuth();
    return successResponse(await getProfile(user.id));
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await requireAuth();
    enforceRateLimit(`profile:${user.id}`, 30, 60_000);
    const data = updateProfileSchema.strict().parse(await readJson(request));
    return successResponse(await updateProfile(user.id, data), 'Profile updated');
  } catch (err) {
    return handleApiError(err);
  }
}
