// Small browser-side fetch helper for the JSON API envelope ({ success, data, error, code }).
'use client';

export class ClientApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code?: string,
    public readonly details?: Record<string, string[]>
  ) {
    super(message);
    this.name = 'ClientApiError';
  }
}

export async function api<T = unknown>(
  url: string,
  init?: Omit<RequestInit, 'body'> & { json?: unknown }
): Promise<{ data: T; message?: string }> {
  const { json, headers, ...rest } = init ?? {};
  let res: Response;
  try {
    res = await fetch(url, {
      credentials: 'same-origin',
      ...rest,
      headers: { ...(json !== undefined ? { 'Content-Type': 'application/json' } : {}), ...headers },
      body: json !== undefined ? JSON.stringify(json) : undefined,
    });
  } catch {
    throw new ClientApiError('Network error. Check your connection and try again.', 0, 'NETWORK');
  }
  let body: { success?: boolean; data?: T; message?: string; error?: string; code?: string; details?: Record<string, string[]> } | null = null;
  try {
    body = await res.json();
  } catch {
    /* non-JSON */
  }
  if (!res.ok || !body || body.success === false) {
    throw new ClientApiError(body?.error ?? `Request failed (${res.status})`, res.status, body?.code, body?.details);
  }
  return { data: body.data as T, message: body.message };
}
