// Memory API (owner only)
//   GET    /api/user/memories?characterSlug=   { enabled, memories }
//   POST   /api/user/memories                  { characterSlug, value }   (requires memory enabled)
//   DELETE /api/user/memories?characterSlug=   delete all (optionally one character's)

import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/auth';
import { successResponse, handleApiError } from '@/lib/api-helpers';
import { readJson } from '@/lib/api-input';
import { addMemory, deleteAllMemories, isMemoryEnabled, listMemories, MAX_MEMORY_LENGTH } from '@/services/ai/memory';

const postSchema = z.object({ characterSlug: z.string().min(1).max(80), value: z.string().min(1).max(MAX_MEMORY_LENGTH * 2) }).strict();

export async function GET(request: NextRequest) {
  try {
    const user = await requireAuth();
    const slug = new URL(request.url).searchParams.get('characterSlug') ?? undefined;
    const [enabled, memories] = await Promise.all([isMemoryEnabled(user.id), listMemories(user.id, slug?.slice(0, 80))]);
    return successResponse({ enabled, memories, maxLength: MAX_MEMORY_LENGTH });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth();
    const body = postSchema.parse(await readJson(request));
    return successResponse(await addMemory(user.id, body.characterSlug, body.value, 'user_form'), 'Memory saved', 201);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const user = await requireAuth();
    const slug = new URL(request.url).searchParams.get('characterSlug') ?? undefined;
    const deleted = await deleteAllMemories(user.id, slug?.slice(0, 80));
    return successResponse({ deleted }, 'Memories deleted');
  } catch (err) {
    return handleApiError(err);
  }
}
