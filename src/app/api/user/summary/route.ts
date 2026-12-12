// GET /api/user/summary — everything the personalised dashboard shows, from the database.
import { requireAuth } from '@/lib/auth';
import { successResponse, handleApiError } from '@/lib/api-helpers';
import { getDashboardSummary } from '@/services/account/overview';

export async function GET() {
  try {
    const user = await requireAuth();
    return successResponse(await getDashboardSummary(user.id));
  } catch (err) {
    return handleApiError(err);
  }
}
