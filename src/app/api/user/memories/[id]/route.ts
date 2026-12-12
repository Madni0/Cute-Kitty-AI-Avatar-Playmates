// DELETE /api/user/memories/[id] — deletes one of the caller's own memories.

import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/auth';
import { successResponse, handleApiError } from '@/lib/api-helpers';
import { ApiError } from '@/lib/api-error';
import { deleteMemory } from '@/services/ai/memory';

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireAuth();
    const id = z.string().uuid().safeParse((await params).id);
    if (!id.success || !(await deleteMemory(user.id, id.data))) {
      throw new ApiError('VALIDATION_ERROR', 'Memory not found.', 404);
    }
    return successResponse(undefined, 'Memory deleted');
  } catch (err) {
    return handleApiError(err);
  }
}
