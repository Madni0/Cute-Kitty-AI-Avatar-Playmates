// POST /api/conversations/[id]/messages/stream — Server-Sent Events.
// Events (JSON in `data:`): user | delta | replace | done | error
// Pre-flight failures (auth, validation, moderation, AI not configured) return a normal JSON HTTP error.

import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/auth';
import { handleApiError } from '@/lib/api-helpers';
import { readJson } from '@/lib/api-input';
import { ApiError } from '@/lib/api-error';
import { streamMessage } from '@/services/chat';

export const dynamic = 'force-dynamic';
const bodySchema = z.object({ content: z.string() }).strict();

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireAuth();
    const id = z.string().uuid().safeParse((await params).id);
    if (!id.success) throw new ApiError('CONVERSATION_NOT_FOUND', 'Conversation not found.', 404);
    const { content } = bodySchema.parse(await readJson(request));
    const events = await streamMessage(user, id.data, content);
    const enc = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        try {
          for await (const ev of events) {
            controller.enqueue(enc.encode(`event: ${ev.type}\ndata: ${JSON.stringify(ev)}\n\n`));
          }
        } catch {
          controller.enqueue(
            enc.encode(`event: error\ndata: ${JSON.stringify({ type: 'error', code: 'AI_PROVIDER_ERROR', message: 'Stream failed.' })}\n\n`)
          );
        } finally {
          controller.close();
        }
      },
    });
    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
