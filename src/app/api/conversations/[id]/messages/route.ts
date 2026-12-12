// POST /api/conversations/[id]/messages — non-streaming send. Body: { content }

import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/auth';
import { successResponse, handleApiError } from '@/lib/api-helpers';
import { readJson } from '@/lib/api-input';
import { ApiError } from '@/lib/api-error';
import { sendMessage } from '@/services/chat';

const bodySchema = z.object({ content: z.string() }).strict();

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireAuth();
    const id = z.string().uuid().safeParse((await params).id);
    if (!id.success) throw new ApiError('CONVERSATION_NOT_FOUND', 'Conversation not found.', 404);
    const { content } = bodySchema.parse(await readJson(request));
    return successResponse(await sendMessage(user, id.data, content));
  } catch (err) {
    return handleApiError(err);
  }
}
