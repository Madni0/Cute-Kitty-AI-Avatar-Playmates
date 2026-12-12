// =============================================================
// src/services/avatar/actions/service.ts
// Action pipeline glue (database + session ownership).
//   utterance -> interpret -> validate/execute (pure) -> persist state -> log
// Every entry point verifies the session belongs to the caller.
// =============================================================

import { prisma } from '@/lib/db';
import { ApiError } from '@/lib/api-error';
import { checkRateLimit } from '@/lib/rate-limit';
import { resolvePersonality } from '@/services/ai/personality-store';
import { getVoiceProfile } from '@/services/voice/voices';
import { ttsHonorsRate } from '@/services/voice/tts';
import { getProvider } from '../providers';
import { interpretUtterance, type ActionRequest, type Interpretation } from './interpreter';
import {
  executeActions,
  parseInteractionState,
  type ActionOutcome,
  type ExecutionPlan,
  type InteractionState,
} from './executor';
import { isKnownAction } from './registry';
import { loadIsDisabled } from './settings';

export interface ActionOutcomeDTO extends ActionOutcome {
  logId: string;
}

export interface OwnedActionSession {
  id: string;
  userId: string;
  provider: string;
  characterId: string;
  characterSlug: string;
  characterName: string;
  state: InteractionState;
}

export interface ActionTurnPlan {
  interpretation: Interpretation;
  plan: ExecutionPlan;
  outcomes: ActionOutcomeDTO[];
  /** True when the whole utterance was just "stop talking" and it was dispatched: no AI reply is generated. */
  skipAi: boolean;
  session: OwnedActionSession;
}

// Per-user limits on recognised actions (spoken or UI).
const ACTIONS_PER_MINUTE = 30;
const SAME_ACTION_PER_MINUTE = 10;

export async function loadOwnedActionSession(
  userId: string,
  sessionId: string,
  now: Date = new Date()
): Promise<OwnedActionSession> {
  const s = await prisma.avatarSession.findFirst({
    where: { id: sessionId, userId },
    include: { character: { select: { slug: true, displayName: true } } },
  });
  if (!s) throw new ApiError('SESSION_NOT_FOUND', 'Session not found.', 404);
  if (s.status !== 'active' || now >= s.expiresAt) throw new ApiError('SESSION_EXPIRED', 'Session has ended.', 410);
  const md = (s.metadata as Record<string, unknown> | null) ?? {};
  return {
    id: s.id,
    userId: s.userId,
    provider: s.provider,
    characterId: s.characterId,
    characterSlug: s.character.slug,
    characterName: s.character.displayName,
    state: parseInteractionState(md.interaction),
  };
}

async function saveState(sessionId: string, state: InteractionState) {
  const row = await prisma.avatarSession.findUnique({ where: { id: sessionId }, select: { metadata: true } });
  const md = (row?.metadata as Record<string, unknown> | null) ?? {};
  await prisma.avatarSession.updateMany({
    where: { id: sessionId, status: 'active' },
    data: { metadata: { ...md, interaction: state as unknown as object } },
  });
}

async function logOutcomes(session: OwnedActionSession, outcomes: ActionOutcome[]): Promise<ActionOutcomeDTO[]> {
  if (outcomes.length === 0) return [];
  const rows = await prisma.$transaction(
    outcomes.map((o) =>
      prisma.avatarActionLog.create({
        data: {
          sessionId: session.id,
          userId: session.userId,
          characterId: session.characterId,
          actionId: o.actionId,
          source: o.source,
          provider: session.provider,
          status: o.status,
          params: o.params as object,
          matched: o.matched?.slice(0, 100),
          message: o.message.slice(0, 300),
        },
        select: { id: true },
      })
    )
  );
  return outcomes.map((o, i) => ({ ...o, logId: rows[i].id }));
}

async function runRequests(
  session: OwnedActionSession,
  requests: ActionRequest[],
  userText: string | undefined
): Promise<{ plan: ExecutionPlan; outcomes: ActionOutcomeDTO[] }> {
  const adapter = getProvider(session.provider);
  if (!adapter) throw new ApiError('PROVIDER_NOT_CONFIGURED', 'Unknown avatar provider.', 503);

  const isDisabled = await loadIsDisabled();
  const voice = getVoiceProfile(session.characterSlug);

  const plan = executeActions(requests, {
    characterName: session.characterName,
    personality: await resolvePersonality(session.characterSlug),
    provider: { id: adapter.id, capabilities: adapter.capabilities },
    isDisabled: (id) => isDisabled(id, adapter.id),
    ttsHonorsRate: ttsHonorsRate(voice),
    state: session.state,
    userText,
    rateLimited: (actionId) => {
      const total = checkRateLimit(`avatar:actions:${session.userId}`, ACTIONS_PER_MINUTE, 60_000);
      const same = checkRateLimit(`avatar:actions:${session.userId}:${actionId}`, SAME_ACTION_PER_MINUTE, 60_000);
      return !total.ok || !same.ok;
    },
  });

  if (JSON.stringify(plan.state) !== JSON.stringify(session.state)) {
    await saveState(session.id, plan.state);
  }
  const outcomes = await logOutcomes(session, plan.outcomes);
  return { plan, outcomes };
}

/** Spoken path: interpret the transcript, execute, persist, log. Does NOT call the AI. */
export async function planActionsForUtterance(
  userId: string,
  sessionId: string,
  transcript: string,
  now: Date = new Date()
): Promise<ActionTurnPlan> {
  const session = await loadOwnedActionSession(userId, sessionId, now);
  const interpretation = interpretUtterance(transcript, {
    mode: session.state.mode,
    characterName: session.characterName,
    last: session.state.last,
  });
  const { plan, outcomes } = await runRequests(session, interpretation.requests, transcript);

  const onlyStop =
    interpretation.requests.length > 0 &&
    interpretation.requests.every((r) => r.actionId === 'control.stop_speaking') &&
    !interpretation.residual &&
    outcomes.every((o) => o.status === 'dispatched');

  return { interpretation, plan, outcomes, skipAi: onlyStop, session };
}

/** UI path: an explicit structured action (e.g. mode selector). Same validation, no AI reply. */
export async function executeUiAction(
  userId: string,
  sessionId: string,
  actionId: string,
  params: Record<string, unknown>
) {
  if (!isKnownAction(actionId)) throw new ApiError('VALIDATION_ERROR', 'Unknown action.', 400);
  const session = await loadOwnedActionSession(userId, sessionId);
  const request: ActionRequest = { actionId, params, source: 'ui', confidence: 1, matched: 'ui' };
  const { plan, outcomes } = await runRequests(session, [request], undefined);
  return { outcomes, state: plan.state };
}

/** Browser reports what happened to a dispatched client command. Only the owner can, and only once. */
export async function reportActionResult(
  userId: string,
  sessionId: string,
  logId: string,
  status: 'executed' | 'failed',
  error?: string
) {
  const log = await prisma.avatarActionLog.findFirst({ where: { id: logId, sessionId, userId } });
  if (!log) throw new ApiError('SESSION_NOT_FOUND', 'Action not found.', 404);
  const r = await prisma.avatarActionLog.updateMany({
    where: { id: logId, status: 'dispatched' },
    data: { status, error: status === 'failed' ? (error ?? 'Client reported failure').slice(0, 300) : null },
  });
  if (r.count !== 1) throw new ApiError('VALIDATION_ERROR', 'This action was already finalised.', 409);
  return { logId, status };
}
