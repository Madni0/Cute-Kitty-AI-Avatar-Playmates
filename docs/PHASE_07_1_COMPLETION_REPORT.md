# Phase 07.1 — Completion Report

Date: 2026-11-18. Scope: complete, correct and validate Phase 07 (live video avatar). Phase 08 was not started.

## Bottom line

The server side of the live avatar is built, hardened and tested against a real PostgreSQL. The browser side is written against the real `simli-client` SDK, **but no live avatar session has ever been run**, because there is no provider API key, no registered avatar, and no approved video plan. Nothing in this report is a measurement of real video, lip-sync, latency or provider behaviour.

**A blocker discovered along the way, outside Phase 07:** the login, register and forgot-password pages are still non-functional Phase 02 stubs (submit buttons are `disabled`; the login handler says "No actual auth — just validation demo"). My Phase 03 summary said these were connected to real authentication; **that was wrong for the UI**. The auth API routes exist, but no real user can sign in through the website today, so no real user can reach the live avatar page. See §11.

---

## 1. What was already present (Phase 07 as delivered earlier)

- 12-profile avatar registry, adapters for Simli/HeyGen/D-ID, session start/end API, `/avatar/[slug]` page, `/admin/avatars` page, `AvatarSession` table.
- Problems found on inspection (all corrected below):
  - Adapters used endpoints written **from memory**; Simli's was outdated, and HeyGen/D-ID calls were unverified.
  - The browser code never opened a provider stream. The "dev adapter" played a synthetic tone and a **fake lip-sync/blink overlay on a portrait** (removed in Phase 07, now fully gone).
  - Invented avatar IDs (blanked in Phase 07) and, in Phase 06, **invented voice IDs** (blanked now).
  - Usage was reported by the browser (`PATCH` with a client-sent duration): trivially manipulable, and lost if the tab closed.
  - Allowances were my own invented numbers (3/15/90/300 minutes).
  - No concurrency guard, no heartbeats, no expiry, no rate limiting.
  - Phase 03 claimed migrations; **no `prisma/migrations` directory existed.**
  - The voice pipeline would **fabricate user speech** in two places (a default "Hello! I'm glad to speak with you." when STT returned nothing, and an auto-sent "Hello! I'm so excited…" as if the user said it) and the dev STT adapter returns made-up transcripts.

## 2. What was corrected

| Area | Change |
| --- | --- |
| Provider adapters | Rebuilt against the real SDK. Old `simli.ts`/`heygen.ts`/`did.ts` deleted. HeyGen, Tavus, D-ID are registered but return `PROVIDER_NOT_IMPLEMENTED` (no request code from memory). |
| Browser connection | Rewritten on `simli-client` 3.2.0. No portrait, no prerecorded video, no fake animation. |
| Usage accounting | Server timestamps only. Client durations are no longer read anywhere. |
| Sessions | Heartbeat, server expiry, abandoned-session reaping, one active session per user enforced by a **database partial unique index**, resume/reconnect, replace. |
| Allowances | Stored as configurable, **unapproved + inactive** data. Unapproved values grant nothing. No prices exist anywhere. |
| Voice IDs | All 12 provider voice IDs blanked (unverified). TTS no longer silently falls back to a default ElevenLabs voice; it uses OpenAI's documented built-in voice names until a verified ID is set. |
| Fabricated speech | Removed the default transcript; removed the auto-sent fake user greeting (the character now speaks its own configured greeting; no user message is created). Avatar turns refuse to run on the dev STT/TTS/LLM adapters. |
| Migrations | Baseline migration generated from the schema and **applied to a real PostgreSQL 18**; drift check reports empty diff. `prisma.config.ts` now carries the datasource URL so `migrate deploy` works. |
| `/avatar` route | Added to the login-protected routes. |
| Expression claims | Removed the "facial animation parameters" fields; the UI shows detected tone as text only (Simli's SDK exposes no expression control). |

## 3. Selected provider and official documentation references

**Provisional recommendation: Simli**, for architectural fit (audio-in / video-out, so our personality + memory + voice stack drives it unchanged). It is **not** a final selection. Full comparison and evidence grading: [`docs/PHASE_07_PROVIDER_EVALUATION.md`](PHASE_07_PROVIDER_EVALUATION.md).

Evidence quality, stated plainly:
- Simli's API contract is **verified from the installed `simli-client@3.2.0` package** (typings, README, compiled JS).
- Everything else, including all pricing, custom-avatar creation and **commercial/content licensing**, is *reported by search summaries or unknown*. The search tool returned redirected summaries, not the vendor documentation pages themselves. Documentation roots to read before commitment: docs.simli.com, docs.liveavatar.com (HeyGen), docs.tavus.io, docs.d-id.com.

## 4. Implemented files and APIs

Services (`src/services/avatar/`): `types.ts`, `avatars.ts` (registry derived from `config/characters.ts`), `plans.ts`, `session.ts`, `index.ts` (voice-to-avatar pipeline), `providers/{types,simli,unimplemented,index}.ts`.
Shared: `src/lib/api-error.ts`, `api-input.ts`, `rate-limit.ts`.
Browser: `src/hooks/useAvatarConversation.ts`, `src/components/avatar/AvatarVideoCallScreen.tsx`.
Admin UI: `src/app/admin/avatars/page.tsx`.

| Endpoint | Purpose |
| --- | --- |
| `POST /api/avatar/session` | Start / resume (`resumeSessionId`) / replace (`replaceExisting`). Returns a short-lived provider token, never the API key. |
| `POST /api/avatar/session/heartbeat` | Keep alive; server-computed remaining time. |
| `POST /api/avatar/session/end` | End (idempotent, `sendBeacon`-safe). Billing ignores any client duration. |
| `POST /api/avatar/turn` | One turn (speech or text) or the character greeting. Character comes from the server session. |
| `GET /api/avatar/allowance` | Server-computed remaining allowance. |
| `POST /api/avatar/reap` | Scheduled cleanup; requires `CRON_SECRET`. |
| `GET /api/admin/avatars`, `PATCH /api/admin/avatars/[slug]`, `POST /api/admin/avatars/test`, `GET/PUT /api/admin/avatars/plans` | Admin management. |

The old `PATCH /api/avatar/session` (client-reported duration) was removed.

## 5. Database changes

- `AvatarSession`: added `lastHeartbeatAt`, `expiresAt`, `endReason`, `billedSeconds`; status values `active|completed|expired|failed`; new indexes.
- New `AvatarProviderEvent` (connection tests and provider errors; no secrets) and `VideoPlanSetting` (allowances, unapproved by default, no price column).
- `Subscription.planKey` (optional) links a user to a plan row. **Nothing assigns it yet**; that belongs to billing.
- `prisma/migrations/20261118000000_baseline/migration.sql` (20 tables) plus a hand-written partial unique index `avatar_sessions_one_active_per_user`. Prisma cannot express it; it is documented in the migration and verified by tests.

## 6. Security improvements

- API keys server-side only; admin status endpoints expose env var *names*, never values (tested).
- Provider token is session-scoped and its `maxSessionLength` equals the remaining allowance.
- Ownership enforced inside the DB query (another user's session id simply does not exist for you).
- One active session per user is a database guarantee (verified by a mutation test: with the index dropped, the race test fails).
- Billing from server clock; heartbeat timeout reaps abandoned tabs and bills only to the last heartbeat; closing is idempotent and can't be resurrected by a late heartbeat.
- Rate limits on start, heartbeat, end, turn, admin test. **In-memory, per process**; use a shared store if you run more than one instance.
- Input validation (zod), audio type/size limits, strict admin PATCH schemas.
- Honest failure codes (`PROVIDER_NOT_CONFIGURED`, `AVATAR_NOT_CONFIGURED`, `AVATAR_INACTIVE`, `PLANS_NOT_APPROVED`, …). No fabricated sessions, IDs or streams.
- Privacy UI: consent text before any mic prompt; mic records only while *Talk* is held with a visible "Recording" indicator; camera never used; voice-clip handling disclosed.

## 7. Tests executed and actual results

Run against a throwaway embedded **PostgreSQL 18.6** on this machine. Sources in `tests/phase07/`.

| Suite | Result | Real vs mocked |
| --- | --- | --- |
| Registry + provider adapters | **9/9 pass** | Registry/files real; Simli HTTP **mocked** |
| Sessions, allowance, concurrency, expiry, abandonment, billing, isolation | **26/26 pass** | Real DB + real code; Simli HTTP **mocked** |
| Voice→personality→TTS wiring, gates, persistence | **7/7 pass** | Real DB + code; OpenAI and Simli HTTP **mocked** |
| HTTP API on the real production server (auth, validation, authz, admin, rate limit, cron, page) | **11/11 pass** | Real server + real DB; provider simply unconfigured |

Also: mutation check (drop the one-active-session index → the race test and DB-constraint test fail, then restored); migration applied cleanly and `migrate status` reports up to date; drift check returns "empty migration".

**What these do NOT prove:** that Simli (or any provider) works. Every provider-success path is mocked.

## 8. Production build

`tsc --noEmit`: 0 errors. `next build`: success, 83 routes. One pre-existing Turbopack warning about `fs.readdir` in `services/storage` (unchanged since Phase 04).

## 9. Missing environment variables and onboarding requirements

Required for live video: `SIMLI_API_KEY`, plus a real Simli **face/avatar ID per character** entered in `/admin/avatars`, **and** real AI + STT + TTS credentials (`OPENAI_API_KEY` or `ANTHROPIC_API_KEY`; `OPENAI_API_KEY` or `DEEPGRAM_API_KEY`; and a TTS provider with a verified voice ID or `OPENAI_API_KEY` for the built-in fallback voices). Optional: `CRON_SECRET`, `AVATAR_COST_PER_MINUTE_USD` (your own contracted rate; hides cost estimates if unset), and the `AVATAR_*` timing variables. All documented in `.env.example`.
Onboarding that cannot be done in code: create each character's avatar with the provider from your own authorized images; confirm in writing that the provider's terms permit these characters (several are lingerie/glamour-themed adults); approve the video plans and set `subscriptions.plan_key` when billing exists.

## 10. Features that still require real provider credentials (untested, therefore unverified)

Live video connection and first-frame time; lip-sync quality; interruption (`ClearBuffer`) behaviour; browser reconnection against a real provider; the PCM16 16 kHz conversion path (written to the SDK README spec, never executed in a browser); mobile browsers; any latency or bandwidth number. **No performance measurements exist.** Test-suite timings on a local database are not product benchmarks.

## 11. Remaining blockers and limitations

1. **Auth UI is not wired** (login/register/forgot-password are disabled stubs). Without this, nobody can sign in through the site. I did not change it (out of Phase 07.1 scope) but it must be fixed before any user-facing launch.
2. **Responsive UI was not browser-verified.** The browser check was blocked by the login stub above. Layout uses flex-wrap, `min-h-[100dvh]` and safe-area padding, but I have not seen it render at tablet/phone sizes.
3. **No streaming upstream:** the LLM reply and TTS audio are produced whole, then sent to the avatar in 200 ms chunks. Provider-side streaming is possible, but our LLM/TTS path does not stream into it yet. Input is push-to-talk (no voice-activity detection).
4. **No facial-expression, gesture or blink control.** Simli's SDK exposes none, so none is claimed. Emotion metadata is shown as text only.
5. **No age verification.** Only an 18+ / fictional-adult notice. All characters are described as fictional adults, but there is no enforcement mechanism.
6. **No plan is active**, so ordinary users get `PLANS_NOT_APPROVED` until an admin approves and activates plans (admins can test without a plan).
7. Provider pricing and licensing are unverified (see the evaluation document).
8. Rate limiter is per-process. Abandoned sessions are reaped lazily on activity and by `POST /api/avatar/reap`; production needs a scheduler calling it.
9. Test-database setup in `tests/phase07/pg/` was copied from the folder actually used; the copied setup path itself was not re-run.
