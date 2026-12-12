// GET/PUT /api/admin/avatars/plans — configurable video-chat allowances.
// Plans start UNAPPROVED + INACTIVE. Approving is a deliberate admin action. No prices exist here.

import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAdmin } from '@/lib/auth';
import { successResponse, handleApiError } from '@/lib/api-helpers';
import { readJson } from '@/lib/api-input';
import { ApiError } from '@/lib/api-error';
import { listPlans, updatePlan } from '@/services/avatar';

const schema = z
  .object({
    planKey: z.string().min(1).max(60),
    allowanceMinutes: z.number().int().min(1).max(100_000).optional(),
    approved: z.boolean().optional(),
    active: z.boolean().optional(),
    label: z.string().trim().min(1).max(100).optional(),
  })
  .strict();

export async function GET() {
  try {
    await requireAdmin();
    return successResponse(await listPlans());
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(request: NextRequest) {
  try {
    await requireAdmin();
    const parsed = schema.safeParse(await readJson(request));
    if (!parsed.success) throw new ApiError('VALIDATION_ERROR', 'Invalid plan update.', 400);
    const { planKey, ...patch } = parsed.data;
    if (patch.active && patch.approved === false) {
      throw new ApiError('VALIDATION_ERROR', 'A plan cannot be active while unapproved.', 400);
    }
    const existing = (await listPlans()).find((p) => p.planKey === planKey);
    if (!existing) throw new ApiError('VALIDATION_ERROR', 'Unknown plan.', 404);
    if (patch.active && !(patch.approved ?? existing.approved)) {
      throw new ApiError('VALIDATION_ERROR', 'Approve the plan before activating it.', 400);
    }
    return successResponse(await updatePlan(planKey, patch), 'Plan updated');
  } catch (err) {
    return handleApiError(err);
  }
}
