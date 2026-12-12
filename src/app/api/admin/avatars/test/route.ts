// POST /api/admin/avatars/test — provider connection test for one character.
// Reports the provider's real answer. Never reports success unless the provider accepted the request.

import { NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { successResponse, handleApiError } from '@/lib/api-helpers';
import { readJson } from '@/lib/api-input';
import { enforceRateLimit } from '@/lib/rate-limit';
import { ApiError } from '@/lib/api-error';
import { resolveAvatarProfile } from '@/services/avatar';
import { getProvider } from '@/services/avatar/providers';

const schema = z.object({ slug: z.string().min(1).max(100) });

export async function POST(request: NextRequest) {
  try {
    const admin = await requireAdmin();
    enforceRateLimit(`avatar:test:${admin.id}`, 10, 60_000);

    const parsed = schema.safeParse(await readJson(request));
    if (!parsed.success) throw new ApiError('VALIDATION_ERROR', 'Invalid request.', 400);

    const profile = await resolveAvatarProfile(parsed.data.slug);
    if (!profile) throw new ApiError('CHARACTER_NOT_FOUND', 'Unknown avatar character.', 404);
    const adapter = getProvider(profile.provider);
    if (!adapter) throw new ApiError('PROVIDER_NOT_CONFIGURED', 'Unknown provider.', 400);

    const result = await adapter.testConnection(profile.avatarId || undefined);

    const character = await prisma.character.findUnique({ where: { slug: profile.slug }, select: { id: true } });
    await prisma.avatarProviderEvent.create({
      data: {
        provider: adapter.id,
        characterId: character?.id ?? null,
        kind: 'connection_test',
        ok: result.ok,
        code: result.code,
        message: result.message.slice(0, 500),
      },
    });

    return successResponse({ provider: adapter.id, ...result, testedAt: new Date().toISOString() });
  } catch (err) {
    return handleApiError(err);
  }
}
