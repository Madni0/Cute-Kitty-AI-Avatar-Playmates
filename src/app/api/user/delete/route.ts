// POST /api/user/delete { password, confirmation: "DELETE" } — permanently deletes the caller's account.
// Responds `deleted: true` only after re-reading the database and confirming the row is gone.
import { NextRequest } from 'next/server';
import { z } from 'zod';
import { destroySession, requireAuth } from '@/lib/auth';
import { successResponse, handleApiError } from '@/lib/api-helpers';
import { readJson } from '@/lib/api-input';
import { enforceRateLimit } from '@/lib/rate-limit';
import { ApiError } from '@/lib/api-error';
import { deleteAccount } from '@/services/account';

const schema = z.object({ password: z.string().min(1).max(128), confirmation: z.string() }).strict();

export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth();
    enforceRateLimit(`delete:${user.id}`, 5, 60 * 60_000);
    const body = schema.parse(await readJson(request));
    if (body.confirmation !== 'DELETE') throw new ApiError('CONFIRMATION_REQUIRED', 'Type DELETE to confirm.', 400);
    const result = await deleteAccount(user.id, body.password);
    await destroySession();
    return successResponse(result, result.deleted ? 'Account deleted' : 'Deletion could not be confirmed');
  } catch (err) {
    return handleApiError(err);
  }
}
