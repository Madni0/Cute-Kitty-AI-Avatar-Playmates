// =============================================================
// Conversations API
//   GET  /api/conversations?characterSlug=   list the signed-in user's conversations
//   POST /api/conversations                  create { characterSlug, mode? }
// =============================================================

import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/auth';
import { requireAiAccess } from '@/lib/access';
import { successResponse, handleApiError } from '@/lib/api-helpers';
import { readJson } from '@/lib/api-input';
import { createConversation, listConversations, chatStatus, greetingFor } from '@/services/chat';
import { resolvePersonality } from '@/services/ai/personality-store';
import { supportedModesFor } from '@/services/avatar/actions/modes';

const createSchema = z.object({
  characterSlug: z.string().min(1).max(80),
  mode: z.string().max(40).optional(),
});

export async function GET(request: NextRequest) {
  try {
    const user = await requireAuth();
    const slug = new URL(request.url).searchParams.get('characterSlug') ?? undefined;
    const conversations = await listConversations(user.id, slug?.slice(0, 80));
    const personality = slug ? await resolvePersonality(slug.slice(0, 80)) : undefined;
    return successResponse({
      conversations,
      status: chatStatus(),
      greeting: personality ? await greetingFor(user.id, personality.greeting) : null,
      supportedModes: personality ? supportedModesFor(personality) : null,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireAiAccess();
    const body = createSchema.parse(await readJson(request));
    const created = await createConversation(user, body.characterSlug, body.mode);
    return successResponse(created, 'Conversation created', 201);
  } catch (err) {
    return handleApiError(err);
  }
}
