// Favourites (reuses UserCharacterLibrary).  GET list | POST { characterSlug } -> 201, 409 if already a favourite.
import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/auth';
import { successResponse, handleApiError } from '@/lib/api-helpers';
import { readJson } from '@/lib/api-input';
import { enforceRateLimit } from '@/lib/rate-limit';
import { addFavorite, listFavorites } from '@/services/account/favorites';

export async function GET() {
  try {
    const user = await requireAuth();
    return successResponse({ favorites: await listFavorites(user.id) });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth();
    enforceRateLimit(`fav:${user.id}`, 60, 60_000);
    const { characterSlug } = z.object({ characterSlug: z.string().min(1).max(80) }).strict().parse(await readJson(request));
    return successResponse(await addFavorite(user.id, characterSlug), 'Added to favorites', 201);
  } catch (err) {
    return handleApiError(err);
  }
}
