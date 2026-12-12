// PATCH /api/admin/avatars/[slug] — set provider, provider avatar ID, active flag.

import { NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { successResponse, handleApiError } from '@/lib/api-helpers';
import { readJson } from '@/lib/api-input';
import { ApiError } from '@/lib/api-error';
import { getDefaultAvatarProfile, mergeAvatarConfig } from '@/services/avatar';
import { AVATAR_PROVIDER_IDS } from '@/services/avatar/types';

const schema = z
  .object({
    provider: z.enum(AVATAR_PROVIDER_IDS as [string, ...string[]]).optional(),
    avatarId: z.string().trim().max(200).regex(/^[A-Za-z0-9._:-]*$/, 'Invalid avatar ID characters').optional(),
    active: z.boolean().optional(),
  })
  .strict();

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  try {
    await requireAdmin();
    const { slug } = await params;

    const base = getDefaultAvatarProfile(slug);
    if (!base) throw new ApiError('CHARACTER_NOT_FOUND', 'Unknown avatar character.', 404);

    const parsed = schema.safeParse(await readJson(request));
    if (!parsed.success) {
      throw new ApiError('VALIDATION_ERROR', parsed.error.issues[0]?.message ?? 'Invalid request.', 400);
    }

    const character = await prisma.character.findUnique({ where: { slug } });
    if (!character) throw new ApiError('CHARACTER_NOT_FOUND', 'Character not found in database.', 404);

    const aiConfig = (character.aiConfig as Record<string, unknown> | null) ?? {};
    const current = (aiConfig.avatarConfig as Record<string, unknown> | undefined) ?? {};
    const next = { ...current, ...parsed.data };

    const effective = mergeAvatarConfig(base, next as { provider?: string; avatarId?: string; active?: boolean });
    if (effective.active && !effective.avatarId) {
      throw new ApiError('AVATAR_NOT_CONFIGURED', 'Register a provider avatar ID before activating this character.', 400);
    }

    await prisma.character.update({
      where: { slug },
      data: { aiConfig: { ...aiConfig, avatarConfig: { ...next, updatedAt: new Date().toISOString() } } },
    });

    return successResponse(
      { slug, provider: effective.provider, avatarId: effective.avatarId, active: effective.active },
      'Avatar configuration updated'
    );
  } catch (err) {
    return handleApiError(err);
  }
}
