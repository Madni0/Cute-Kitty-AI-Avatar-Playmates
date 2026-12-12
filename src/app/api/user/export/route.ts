// GET /api/user/export — downloads the caller's own data as JSON (no password hash, no session tokens).
import { requireAuth } from '@/lib/auth';
import { handleApiError } from '@/lib/api-helpers';
import { enforceRateLimit } from '@/lib/rate-limit';
import { buildExport } from '@/services/account';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const user = await requireAuth();
    enforceRateLimit(`export:${user.id}`, 5, 60 * 60_000);
    const data = await buildExport(user.id);
    return new Response(JSON.stringify(data, null, 2), {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="cute-kitty-data-export.json"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
