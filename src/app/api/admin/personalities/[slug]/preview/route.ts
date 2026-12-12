// POST /api/admin/personalities/[slug]/preview
// Body: { mode?, draft?: partial override, sample?: string }
// Returns the system prompt built from the (optionally unsaved) draft. A sample reply is generated
// ONLY when `sample` is provided AND a real AI provider is configured; otherwise sampleReply is null
// and `sampleUnavailableReason` says why. Nothing is ever fabricated.

import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAdmin } from '@/lib/auth';
import { successResponse, handleApiError } from '@/lib/api-helpers';
import { readJson } from '@/lib/api-input';
import { ApiError } from '@/lib/api-error';
import { enforceRateLimit } from '@/lib/rate-limit';
import { ALL_CONVERSATION_MODES, getPersonalityBySlug, type ConversationMode } from '@/services/ai/personalities';
import { resolvePersonality, validateOverride } from '@/services/ai/personality-store';
import { generateSystemPrompt } from '@/services/ai/prompt-generator';
import { chatCompletion, isAIConfigured, AIProviderError, AITimeoutError } from '@/services/ai';
import { screenUserMessage } from '@/services/moderation';

const bodySchema = z
  .object({
    mode: z.enum(ALL_CONVERSATION_MODES as [ConversationMode, ...ConversationMode[]]).optional(),
    draft: z.record(z.string(), z.unknown()).optional(),
    sample: z.string().max(500).optional(),
  })
  .strict();

export async function POST(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const admin = await requireAdmin();
    const slug = (await params).slug;
    if (!getPersonalityBySlug(slug)) throw new ApiError('CHARACTER_NOT_FOUND', 'Character not found.', 404);
    enforceRateLimit(`admin-preview:${admin.id}`, 20, 60_000);
    const body = bodySchema.parse(await readJson(request, 128 * 1024));
    const base = (await resolvePersonality(slug))!;
    const draft = body.draft ? await validateOverride(body.draft, admin.id) : {};
    const effective = { ...base, ...draft, ...(draft.conversationModes ? { conversationModesCustomized: true } : {}) };
    const mode = (body.mode ?? 'normal') as (typeof ALL_CONVERSATION_MODES)[number];
    const systemPrompt = generateSystemPrompt({ character: effective, conversationMode: mode, messageCount: 0, memoryEnabled: false });

    let sampleReply: string | null = null;
    let sampleUnavailableReason: string | null = null;
    if (body.sample) {
      if (screenUserMessage(body.sample).action !== 'allow') {
        sampleUnavailableReason = 'The sample message was not allowed.';
      } else if (!isAIConfigured()) {
        sampleUnavailableReason = 'No AI provider is configured on this server, so no sample reply can be generated.';
      } else {
        try {
          const r = await chatCompletion(
            [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: body.sample },
            ],
            { maxTokens: 300 },
            admin.id
          );
          sampleReply = r.content;
        } catch (e) {
          sampleUnavailableReason =
            e instanceof AITimeoutError ? 'The AI provider timed out.' : e instanceof AIProviderError ? 'The AI provider returned an error.' : 'The AI provider is unavailable.';
        }
      }
    }
    return successResponse({ systemPrompt, greeting: effective.greeting, sampleReply, sampleUnavailableReason });
  } catch (err) {
    return handleApiError(err);
  }
}
