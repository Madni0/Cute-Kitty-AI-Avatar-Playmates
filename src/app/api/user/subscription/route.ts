// GET /api/user/subscription — real subscription row, real allowance/usage, plan rows marked pending until approved.
import { requireAuth } from '@/lib/auth';
import { successResponse, handleApiError } from '@/lib/api-helpers';
import { getSubscriptionOverview } from '@/services/account/overview';

export async function GET() {
  try {
    const user = await requireAuth();
    return successResponse(await getSubscriptionOverview(user.id));
  } catch (err) {
    return handleApiError(err);
  }
}
