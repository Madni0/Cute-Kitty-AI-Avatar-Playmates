// POST /api/user/conversations/clear { confirm: true, characterSlug? } — deletes the caller's conversation history.
// The response reports what the database actually deleted.
import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/auth';
import { successResponse, handleApiError } from '@/lib/api-helpers';
import { readJson } from '@/lib/api-input';
import { enforceRateLimit } from '@/lib/rate-limit';
import { ApiError } from '@/lib/api-error';
import { clearConversationHistory } from '@/services/account';

const schema = z.object({ confirm: z.boolean(), characterSlug: z.string().min(1).max(80).optional() }).strict();

export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth();
    enforceRateLimit(`clear:${user.id}`, 10, 60 * 60_000);
    const body = schema.parse(await readJson(request));
    if (body.confirm !== true) throw new ApiError('CONFIRMATION_REQUIRED', 'Confirmation is required to clear history.', 400);
    return successResponse(await clearConversationHistory(user.id, body.characterSlug), 'Conversation history cleared');
  } catch (err) {
    return handleApiError(err);
  }
}
