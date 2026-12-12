// Local test stack for Phase 08.1 (HARNESS ONLY — nothing here is a real provider):
//   * mock OpenAI-compatible LLM   http://localhost:4401  (POST /chat, JSON + SSE; control: POST /__control, GET /__requests, POST /__reset)
//   * SMTP sink                     smtp://localhost:4402  + mail API http://localhost:4403 (GET /mails, POST /reset)
//   * production Next server        http://localhost:3121  (next start, configured to use the two above)
// Requires a prior `npx next build` and a migrated + seeded database (tests/phase081/seed.mts).
import http from 'node:http';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SMTPServer } from 'smtp-server';
import { simpleParser } from 'mailparser';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..', '..', '..');
const DB = process.env.DATABASE_URL ?? 'postgresql://postgres:testpw@127.0.0.1:54329/ck_test';

// ---------- mock LLM ----------
const llm = { mode: 'ok', requests: [] };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const readBody = (req) => new Promise((res) => { let b = ''; req.on('data', (c) => (b += c)); req.on('end', () => res(b)); });

http
  .createServer(async (req, res) => {
    const url = req.url ?? '';
    if (req.method === 'POST' && url === '/__control') {
      Object.assign(llm, JSON.parse(await readBody(req)));
      return res.end('{}');
    }
    if (req.method === 'GET' && url === '/__requests') {
      res.setHeader('Content-Type', 'application/json');
      return res.end(JSON.stringify(llm.requests));
    }
    if (req.method === 'POST' && url === '/__reset') {
      llm.requests = [];
      llm.mode = 'ok';
      return res.end('{}');
    }
    if (req.method === 'POST' && url === '/chat') {
      const body = JSON.parse(await readBody(req));
      llm.requests.push({ auth: req.headers.authorization ?? null, stream: body.stream, max_tokens: body.max_tokens, messages: body.messages });
      if (llm.mode === 'fail') {
        res.statusCode = 503;
        return res.end('mock provider failure');
      }
      const lastUser = [...body.messages].reverse().find((m) => m.role === 'user')?.content ?? '';
      const reply =
        llm.mode === 'unsafe' ? 'The 15 year old schoolgirl wants sex.' : llm.mode === 'empty' ? '' : `Mock reply to: ${lastUser}`;
      if (!body.stream) {
        res.setHeader('Content-Type', 'application/json');
        return res.end(JSON.stringify({ model: 'mock-model', choices: [{ message: { role: 'assistant', content: reply } }], usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 } }));
      }
      res.setHeader('Content-Type', 'text/event-stream');
      const parts = reply.split(/(?<= )/);
      for (const p of parts) {
        res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: p }, finish_reason: null }] })}\n\n`);
        await sleep(25);
      }
      res.write(`data: ${JSON.stringify({ choices: [{ delta: {}, finish_reason: 'stop' }] })}\n\n`);
      res.write('data: [DONE]\n\n');
      return res.end();
    }
    res.statusCode = 404;
    res.end();
  })
  .listen(4401);

// ---------- SMTP sink ----------
const mails = [];
new SMTPServer({
  authOptional: true,
  disabledCommands: ['STARTTLS', 'AUTH'],
  onData(stream, _session, cb) {
    simpleParser(stream).then((m) => {
      mails.push({ to: m.to?.text ?? '', subject: m.subject ?? '', text: m.text ?? '', html: m.html || '', at: Date.now() });
      cb();
    }, cb);
  },
}).listen(4402);
http
  .createServer((req, res) => {
    if (req.method === 'POST' && req.url === '/reset') {
      mails.length = 0;
      return res.end('{}');
    }
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(mails));
  })
  .listen(4403);

// ---------- Next ----------
const env = {
  ...process.env,
  DATABASE_URL: DB,
  AUTH_SECRET: 'phase081-test-secret-0123456789abcdef0123456789abcdef',
  NEXT_PUBLIC_APP_URL: 'http://localhost:3121',
  SMTP_HOST: '127.0.0.1',
  SMTP_PORT: '4402',
  SMTP_SECURE: 'false',
  EMAIL_FROM: 'Cute Kitty <noreply@ck.test>',
  AI_PROVIDER_URL: 'http://127.0.0.1:4401',
  AI_PROVIDER_KEY: 'mock-key',
  AI_PROVIDER_MODEL: 'mock-model',
  AI_TIMEOUT_MS: '8000',
  NODE_ENV: 'production',
};
delete env.OPENAI_API_KEY;
delete env.ANTHROPIC_API_KEY;
const next = spawn(process.execPath, [path.join(root, 'node_modules', 'next', 'dist', 'bin', 'next'), 'start', '-p', '3121'], { cwd: root, env, stdio: ['ignore', 'pipe', 'pipe'] });
next.stdout.on('data', (d) => process.stdout.write(`[next] ${d}`));
next.stderr.on('data', (d) => process.stdout.write(`[next-err] ${d}`));
next.on('exit', (c) => { console.log('NEXT_EXIT', c); process.exit(1); });

for (let i = 0; i < 60; i++) {
  try {
    const r = await fetch('http://localhost:3121/api/characters');
    if (r.status < 500) break;
  } catch {}
  await sleep(500);
}
console.log('STACK_READY');
process.on('SIGTERM', () => { next.kill(); process.exit(0); });
