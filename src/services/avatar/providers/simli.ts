// =============================================================
// src/services/avatar/providers/simli.ts
// Simli adapter. Implemented against the REAL installed SDK
// (simli-client@3.2.0): server mints a session token with
//   POST https://api.simli.ai/compose/token   header: x-simli-api-key
//   body: SimliSessionRequest JSON  ->  { session_token, warnings }
// The browser then connects with SimliClient(session_token, ...).
// Simli has no server-side terminate/status API in this SDK; sessions are
// bounded by token maxSessionLength / maxIdleTime and by OUR server clock.
// =============================================================

import {
  AvatarProviderError,
  type AvatarProviderAdapter,
  type ConnectionTestResult,
  type CreateProviderSessionInput,
  type ProviderSessionCredentials,
} from './types';

const SIMLI_BASE = process.env.SIMLI_API_BASE_URL || 'https://api.simli.ai';
const TIMEOUT_MS = 10_000;

interface SimliTokenResponse {
  session_token?: string;
  warnings?: string[];
}

async function mintToken(
  avatarId: string,
  maxSessionSeconds: number,
  maxIdleSeconds: number
): Promise<SimliTokenResponse> {
  const apiKey = process.env.SIMLI_API_KEY;
  if (!apiKey) {
    throw new AvatarProviderError('PROVIDER_NOT_CONFIGURED', 'SIMLI_API_KEY is not set.', 'simli', 503);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${SIMLI_BASE}/compose/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-simli-api-key': apiKey },
      body: JSON.stringify({
        faceId: avatarId,
        maxSessionLength: Math.max(10, Math.floor(maxSessionSeconds)),
        maxIdleTime: Math.max(10, Math.floor(maxIdleSeconds)),
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      // Never echo the request (it carries the key header); keep provider body short.
      const text = (await res.text().catch(() => '')).slice(0, 200);
      throw new AvatarProviderError(
        'PROVIDER_ERROR',
        `Simli rejected the session request (HTTP ${res.status})${text ? `: ${text}` : ''}`,
        'simli',
        502
      );
    }

    const json = (await res.json()) as SimliTokenResponse;
    if (!json.session_token) {
      throw new AvatarProviderError('PROVIDER_ERROR', 'Simli response did not include a session token.', 'simli', 502);
    }
    return json;
  } catch (err) {
    if (err instanceof AvatarProviderError) throw err;
    const aborted = (err as Error)?.name === 'AbortError';
    throw new AvatarProviderError(
      'PROVIDER_ERROR',
      aborted ? 'Simli did not respond in time.' : 'Could not reach Simli.',
      'simli',
      502
    );
  } finally {
    clearTimeout(timer);
  }
}

export const simliAdapter: AvatarProviderAdapter = {
  id: 'simli',
  label: 'Simli',
  implemented: true,
  // Derived from the installed simli-client@3.2.0 typings/README. None of this was exercised
  // against a live Simli service (no credentials).
  capabilities: {
    expression_control: {
      supported: false,
      evidence: 'not_documented',
      note: 'simli-client 3.2.0 exposes no facial-expression API.',
    },
    gesture_control: {
      supported: false,
      evidence: 'not_documented',
      note: 'simli-client 3.2.0 exposes no gesture API.',
    },
    head_movement_control: {
      supported: false,
      evidence: 'not_documented',
      note: 'simli-client 3.2.0 exposes no head-movement API (setCamera moves the camera framing, not the avatar).',
    },
    camera_control: {
      supported: true,
      evidence: 'sdk_typings',
      note: 'SimliClient.setCamera({ zoom, ... }) exists; the typings state it is for Trinity-2 faces only. Not verified live.',
    },
    voice_interruption: {
      supported: true,
      evidence: 'sdk_typings',
      note: 'SimliClient.ClearBuffer() drops queued audio so the avatar stops talking.',
    },
    provider_conversation_control: {
      supported: false,
      evidence: 'not_documented',
      note: 'Simli renders audio we send; the conversation (LLM, memory, modes) is owned by this app.',
    },
  },
  requiredEnv: ['SIMLI_API_KEY'],
  supportsServerTermination: false,
  supportsStatusQuery: false,

  isConfigured() {
    return Boolean(process.env.SIMLI_API_KEY);
  },

  async createSession(input: CreateProviderSessionInput): Promise<ProviderSessionCredentials> {
    if (!input.avatarId) {
      throw new AvatarProviderError('AVATAR_NOT_CONFIGURED', 'No Simli face ID is registered for this character.', 'simli', 503);
    }
    const res = await mintToken(input.avatarId, input.maxSessionSeconds, input.maxIdleSeconds);
    return { provider: 'simli', sessionToken: res.session_token!, warnings: res.warnings ?? [] };
  },

  async testConnection(avatarId: string | undefined): Promise<ConnectionTestResult> {
    if (!process.env.SIMLI_API_KEY) {
      return { ok: false, code: 'PROVIDER_NOT_CONFIGURED', message: 'SIMLI_API_KEY is not set on the server.' };
    }
    if (!avatarId) {
      return { ok: false, code: 'AVATAR_NOT_CONFIGURED', message: 'No Simli face ID registered for this character; cannot test.' };
    }
    try {
      await mintToken(avatarId, 30, 15);
      return {
        ok: true,
        message:
          'Simli accepted the API key and face ID and issued a session token. This does NOT prove live video streaming; run a real session to verify.',
      };
    } catch (err) {
      if (err instanceof AvatarProviderError) return { ok: false, code: err.code, message: err.message };
      return { ok: false, code: 'PROVIDER_ERROR', message: 'Unexpected error during connection test.' };
    }
  },
};
