// =============================================================
// Auth Status Route — GET /api/auth (kept for backward compat)
// =============================================================

import { getCurrentUser } from '@/lib/auth';
import { successResponse, handleApiError } from '@/lib/api-helpers';

export async function GET() {
  try {
    const user = await getCurrentUser();

    return successResponse({
      authenticated: !!user,
      user: user ?? undefined,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
