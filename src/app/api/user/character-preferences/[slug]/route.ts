// GET/PUT/DELETE /api/user/character-preferences/[slug] — per-character preferences (never alters the admin personality).
import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { successResponse, handleApiError } from '@/lib/api-helpers';
import { readJson } from '@/lib/api-input';
import { enforceRateLimit } from '@/lib/rate-limit';
import { prisma } from '@/lib/db';
import { ApiError } from '@/lib/api-error';
import { getCharacterPreferences, resetCharacterPreferences, saveCharacterPreferences } from '@/services/personalization';
import { resolvePersonality } from '@/services/ai/personality-store';
import { supportedModesFor } from '@/services/avatar/actions/modes';

type Ctx = { params: Promise<{ slug: string }> };

export async function GET(_r: NextRequest, { params }: Ctx) {
  try {
    const user = await requireAuth();
    const slug = (await params).slug;
    const c = await prisma.character.findUnique({ where: { slug }, select: { id: true, displayName: true } });
    if (!c) throw new ApiError('CHARACTER_NOT_FOUND', 'Character not found.', 404);
    return successResponse({
      characterName: c.displayName,
      preferences: await getCharacterPreferences(user.id, c.id),
      supportedModes: supportedModesFor(await resolvePersonality(slug)),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(request: NextRequest, { params }: Ctx) {
  try {
    const user = await requireAuth();
    enforceRateLimit(`charprefs:${user.id}`, 30, 60_000);
    return successResponse(await saveCharacterPreferences(user.id, (await params).slug, await readJson(request)), 'Preferences saved');
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(_r: NextRequest, { params }: Ctx) {
  try {
    const user = await requireAuth();
    const removed = await resetCharacterPreferences(user.id, (await params).slug);
    return successResponse({ removed }, removed ? 'Preferences reset' : 'No saved preferences for this character');
  } catch (err) {
    return handleApiError(err);
  }
}
