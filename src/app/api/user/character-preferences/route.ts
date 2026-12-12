// GET /api/user/character-preferences — the caller's per-character preferences.
import { requireAuth } from '@/lib/auth';
import { successResponse, handleApiError } from '@/lib/api-helpers';
import { listCharacterPreferences } from '@/services/personalization';

export async function GET() {
  try {
    const user = await requireAuth();
    return successResponse({ items: await listCharacterPreferences(user.id) });
  } catch (err) {
    return handleApiError(err);
  }
}
