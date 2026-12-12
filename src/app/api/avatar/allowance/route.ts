// GET /api/avatar/allowance — remaining video allowance for the signed-in user (server-computed).

import { requireAuth } from '@/lib/auth';
import { successResponse, handleApiError } from '@/lib/api-helpers';
import { getAllowance, reapStale } from '@/services/avatar';

export async function GET() {
  try {
    const user = await requireAuth();
    await reapStale(new Date(), user.id);
    return successResponse(await getAllowance(user.id), 'Video allowance status retrieved');
  } catch (err) {
    return handleApiError(err);
  }
}
