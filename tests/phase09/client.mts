// Shared HTTP helpers for Phase 09 tests. Talks to the production build served by
// tests/phase081/pw/stack.mjs (mock LLM + local SMTP sink: HARNESS ONLY, not real providers).
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import { prisma } from '../../src/lib/db';

export { prisma };
export const BASE = 'http://localhost:3121';
export const LLM = 'http://127.0.0.1:4401';
export const PASSWORD = 'CorrectHorse9!';
const RUN = Date.now();
let seq = 0;
export const email = (p: string) => `${p}${RUN}_${++seq}@ck.test`;

export class Client {
  jar = new Map<string, string>();
  ip = `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;
  async req(path: string, init: RequestInit & { json?: unknown } = {}) {
    const { json, headers, ...rest } = init;
    const res = await fetch(BASE + path, {
      redirect: 'manual',
      ...rest,
      headers: {
        ...(json !== undefined ? { 'Content-Type': 'application/json' } : {}),
        'x-forwarded-for': this.ip,
        cookie: [...this.jar].map(([k, v]) => `${k}=${v}`).join('; '),
        ...headers,
      },
      body: json !== undefined ? JSON.stringify(json) : (rest.body as BodyInit | undefined),
    });
    for (const c of res.headers.getSetCookie()) {
      const [pair, ...attrs] = c.split(';');
      const i = pair.indexOf('=');
      const name = pair.slice(0, i);
      const val = pair.slice(i + 1);
      if (attrs.some((a) => /max-age=0/i.test(a)) || val === '') this.jar.delete(name);
      else this.jar.set(name, val);
    }
    return res;
  }
  async json(path: string, init: RequestInit & { json?: unknown } = {}) {
    const res = await this.req(path, init);
    let body: any = null;
    try {
      body = await res.clone().json();
    } catch {}
    return { status: res.status, body, res };
  }
  post(path: string, json?: unknown) {
    return this.json(path, { method: 'POST', json: json ?? {} });
  }
  put(path: string, json?: unknown) {
    return this.json(path, { method: 'PUT', json: json ?? {} });
  }
  patch(path: string, json?: unknown) {
    return this.json(path, { method: 'PATCH', json: json ?? {} });
  }
  del(path: string) {
    return this.json(path, { method: 'DELETE' });
  }
}

export async function loggedInUser(opts: { displayName?: string } = {}) {
  const e = email('u');
  const user = await prisma.user.create({
    data: {
      email: e,
      passwordHash: await bcrypt.hash(PASSWORD, 8),
      displayName: opts.displayName ?? 'Tester',
      emailVerified: true,
      ageVerifiedAt: new Date(),
      ageVerificationMethod: 'self_declared',
      birthDate: new Date('1990-05-15'),
      profile: { create: {} },
      settings: { create: {} },
      subscription: { create: { tier: 'FREE', status: 'ACTIVE' } },
    },
  });
  const c = new Client();
  const r = await c.post('/api/auth/login', { email: e, password: PASSWORD });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  return { c, user, email: e };
}

let cachedAdmin: Client | undefined;
export async function adminClient() {
  if (cachedAdmin) return cachedAdmin;
  const c = new Client();
  const r = await c.post('/api/auth/login', { email: 'admin@ck.test', password: 'AdminPass123!' });
  assert.equal(r.status, 200, 'admin seed account must exist (run tests/phase081/seed.mts)');
  cachedAdmin = c;
  return c;
}

export async function llm(mode: string) {
  await fetch(`${LLM}/__control`, { method: 'POST', body: JSON.stringify({ mode }) });
}
export async function llmRequests(): Promise<{ stream: boolean; max_tokens?: number; messages: { role: string; content: string }[] }[]> {
  return (await fetch(`${LLM}/__requests`)).json();
}
export async function llmReset() {
  await fetch(`${LLM}/__reset`, { method: 'POST' });
}

/** Smallest valid-signature PNG (1x1 transparent). */
export const PNG_BYTES = Uint8Array.from(
  Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64')
);

export function uploadForm(bytes: Uint8Array, name = 'pic.png', type = 'image/png') {
  const fd = new FormData();
  fd.append('file', new Blob([bytes as BlobPart], { type }), name);
  return fd;
}

export async function newConversation(c: Client, slug = 'cute-kitty', mode?: string) {
  const r = await c.post('/api/conversations', { characterSlug: slug, ...(mode ? { mode } : {}) });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  return r.body.data as { conversation: { id: string; mode: string }; greeting: string | null };
}
