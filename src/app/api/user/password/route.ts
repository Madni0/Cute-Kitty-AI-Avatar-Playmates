// POST /api/user/password { currentPassword, newPassword } — requires the current password; signs out other sessions.
import { NextRequest } from 'next/server';
import { z } from 'zod';
import { getCurrentSessionId, requireAuth } from '@/lib/auth';
import { successResponse, handleApiError } from '@/lib/api-helpers';
import { readJson } from '@/lib/api-input';
import { enforceRateLimit } from '@/lib/rate-limit';
import { changePassword } from '@/services/account';

const schema = z
  .object({
    currentPassword: z.string().min(1).max(128),
    newPassword: z.string().min(8, 'Password must be at least 8 characters').max(128),
  })
  .strict();

export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth();
    enforceRateLimit(`password:${user.id}`, 5, 60 * 60_000);
    const body = schema.parse(await readJson(request));
    const result = await changePassword(user.id, await getCurrentSessionId(), body.currentPassword, body.newPassword);
    return successResponse(result, 'Password changed');
  } catch (err) {
    return handleApiError(err);
  }
}
