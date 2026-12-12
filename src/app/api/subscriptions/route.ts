// =============================================================
// Subscriptions API — GET /api/subscriptions
// =============================================================

import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { successResponse, handleApiError } from '@/lib/api-helpers';

export async function GET() {
  try {
    const user = await requireAuth();

    const subscription = await prisma.subscription.findUnique({
      where: { userId: user.id },
    });

    return successResponse(subscription);
  } catch (err) {
    return handleApiError(err);
  }
}
