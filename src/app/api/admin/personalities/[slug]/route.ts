// Admin personality editor API (admin only).
//   GET    /api/admin/personalities/[slug]   effective + defaults
//   PATCH  /api/admin/personalities/[slug]   { fields?: partial override (null = back to default), enabled?: boolean }
//   DELETE /api/admin/personalities/[slug]   reset to built-in defaults

import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAdmin } from '@/lib/auth';
import { successResponse, handleApiError } from '@/lib/api-helpers';
import { readJson } from '@/lib/api-input';
import { ApiError } from '@/lib/api-error';
import { getPersonalityBySlug } from '@/services/ai/personalities';
import {
  getAdminPersonality,
  resetPersonalityOverride,
  savePersonalityOverride,
  setCharacterEnabled,
} from '@/services/ai/personality-store';

type Ctx = { params: Promise<{ slug: string }> };

async function slugOf(ctx: Ctx): Promise<string> {
  const slug = (await ctx.params).slug;
  if (!getPersonalityBySlug(slug)) throw new ApiError('CHARACTER_NOT_FOUND', 'Character not found.', 404);
  return slug;
}

const patchSchema = z
  .object({ fields: z.record(z.string(), z.unknown()).optional(), enabled: z.boolean().optional() })
  .strict();

export async function GET(_req: NextRequest, ctx: Ctx) {
  try {
    await requireAdmin();
    return successResponse(await getAdminPersonality(await slugOf(ctx)));
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: NextRequest, ctx: Ctx) {
  try {
    const admin = await requireAdmin();
    const slug = await slugOf(ctx);
    const body = patchSchema.parse(await readJson(request, 128 * 1024));
    if (body.fields === undefined && body.enabled === undefined) {
      throw new ApiError('VALIDATION_ERROR', 'Nothing to update.', 422);
    }
    if (body.fields && Object.keys(body.fields).length) await savePersonalityOverride(slug, body.fields, admin.id);
    if (body.enabled !== undefined) await setCharacterEnabled(slug, body.enabled);
    return successResponse(await getAdminPersonality(slug), 'Saved');
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(_req: NextRequest, ctx: Ctx) {
  try {
    const admin = await requireAdmin();
    return successResponse(await resetPersonalityOverride(await slugOf(ctx), admin.id), 'Reset to defaults');
  } catch (err) {
    return handleApiError(err);
  }
}
