// POST /api/avatar/actions/execute — a structured, UI-initiated action (e.g. the mode selector).
// Goes through exactly the same validation / capability / admin checks as spoken commands.
// The action id must be in the registry; params are validated by that action's strict schema.

import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAiAccess } from '@/lib/access';
import { successResponse, handleApiError } from '@/lib/api-helpers';
import { readJson } from '@/lib/api-input';
import { enforceRateLimit } from '@/lib/rate-limit';
import { ApiError } from '@/lib/api-error';
import { executeUiAction } from '@/services/avatar/actions';

const schema = z
  .object({
    sessionId: z.string().uuid(),
    actionId: z.string().min(1).max(60).regex(/^[a-z_]+\.[a-z_]+$/),
    params: z.record(z.string(), z.unknown()).optional(),
  })
  .strict();

export async function POST(request: NextRequest) {
  try {
    const user = await requireAiAccess();
    enforceRateLimit(`avatar:uiaction:${user.id}`, 30, 60_000);
    const parsed = schema.safeParse(await readJson(request));
    if (!parsed.success) throw new ApiError('VALIDATION_ERROR', 'Invalid request.', 400);
    const { sessionId, actionId, params } = parsed.data;
    return successResponse(await executeUiAction(user.id, sessionId, actionId, params ?? {}));
  } catch (err) {
    return handleApiError(err);
  }
}
