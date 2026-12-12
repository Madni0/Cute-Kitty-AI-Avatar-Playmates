// GET/PUT /api/admin/avatar-actions — registry, provider compatibility, usage and errors; enable/disable.
// Settings can only DISABLE. Enabling an action a provider does not support is refused.

import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAdmin } from '@/lib/auth';
import { successResponse, handleApiError } from '@/lib/api-helpers';
import { readJson } from '@/lib/api-input';
import { ApiError } from '@/lib/api-error';
import { getActionAdminOverview, setActionEnabled } from '@/services/avatar/actions';

const schema = z
  .object({
    actionId: z.string().min(1).max(60),
    provider: z.string().min(1).max(30).default('*'),
    enabled: z.boolean(),
  })
  .strict();

export async function GET() {
  try {
    await requireAdmin();
    return successResponse(await getActionAdminOverview());
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(request: NextRequest) {
  try {
    await requireAdmin();
    const parsed = schema.safeParse(await readJson(request));
    if (!parsed.success) throw new ApiError('VALIDATION_ERROR', 'Invalid request.', 400);
    const row = await setActionEnabled(parsed.data.actionId, parsed.data.provider, parsed.data.enabled);
    return successResponse({ actionId: row.actionId, provider: row.provider, enabled: row.enabled }, 'Updated');
  } catch (err) {
    return handleApiError(err);
  }
}
