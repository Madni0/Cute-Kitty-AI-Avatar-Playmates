// DELETE /api/user/favorites/[slug] — 404 if it was not one of the caller's favourites.
import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { successResponse, handleApiError } from '@/lib/api-helpers';
import { enforceRateLimit } from '@/lib/rate-limit';
import { removeFavorite } from '@/services/account/favorites';

export async function DELETE(_r: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const user = await requireAuth();
    enforceRateLimit(`fav:${user.id}`, 60, 60_000);
    await removeFavorite(user.id, (await params).slug);
    return successResponse(undefined, 'Removed from favorites');
  } catch (err) {
    return handleApiError(err);
  }
}
