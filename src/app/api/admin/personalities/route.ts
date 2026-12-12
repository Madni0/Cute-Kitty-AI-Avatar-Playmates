// GET /api/admin/personalities — all 12 characters with effective config, defaults and readiness.

import { requireAdmin } from '@/lib/auth';
import { successResponse, handleApiError } from '@/lib/api-helpers';
import { listAdminPersonalities } from '@/services/ai/personality-store';
import { getAdminReadiness } from '@/services/admin/readiness';

export async function GET() {
  try {
    await requireAdmin();
    const [personalities, readiness] = await Promise.all([listAdminPersonalities(), getAdminReadiness()]);
    return successResponse({
      personalities: personalities.map((p) => ({ ...p, readiness: readiness[p.slug] ?? null })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
