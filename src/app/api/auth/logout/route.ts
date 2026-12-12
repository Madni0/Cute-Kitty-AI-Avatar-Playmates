// =============================================================
// Auth API — POST /api/auth/logout
// =============================================================

import { destroySession } from '@/lib/auth';
import { successResponse, handleApiError } from '@/lib/api-helpers';

export async function POST() {
  try {
    await destroySession();
    return successResponse(undefined, 'Logged out successfully');
  } catch (err) {
    return handleApiError(err);
  }
}
