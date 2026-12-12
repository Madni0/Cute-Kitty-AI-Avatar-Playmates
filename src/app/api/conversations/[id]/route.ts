// GET / PATCH / DELETE /api/conversations/[id] — owner only.

import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/auth';
import { successResponse, handleApiError } from '@/lib/api-helpers';
import { readJson } from '@/lib/api-input';
import { ApiError } from '@/lib/api-error';
import { deleteConversation, getConversation, updateConversation } from '@/services/chat';

const idSchema = z.string().uuid();
const patchSchema = z
  .object({ mode: z.string().max(40).optional(), title: z.string().max(80).optional() })
  .strict();

function parseId(id: string): string {
  const r = idSchema.safeParse(id);
  if (!r.success) throw new ApiError('CONVERSATION_NOT_FOUND', 'Conversation not found.', 404);
  return r.data;
}

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Ctx) {
  try {
    const user = await requireAuth();
    return successResponse(await getConversation(user.id, parseId((await params).id)));
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: NextRequest, { params }: Ctx) {
  try {
    const user = await requireAuth();
    const patch = patchSchema.parse(await readJson(request));
    const conversation = await updateConversation(user.id, parseId((await params).id), patch);
    return successResponse({ conversation }, 'Conversation updated');
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  try {
    const user = await requireAuth();
    await deleteConversation(user.id, parseId((await params).id));
    return successResponse(undefined, 'Conversation deleted');
  } catch (err) {
    return handleApiError(err);
  }
}
