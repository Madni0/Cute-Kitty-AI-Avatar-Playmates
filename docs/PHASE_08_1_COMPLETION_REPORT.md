# Phase 08.1 — Core System Recovery, Authentication & AI Conversation Completion

Status: **implemented and tested against a local harness. Not production-ready until the credentials in §12 are supplied.**
Phase 09 was **not** started.

Test environment: throwaway PostgreSQL 18, production build (`next build` + `next start`), Chromium via Playwright.
Two **test doubles** were used and are labelled as such everywhere: a *mock OpenAI-compatible LLM* and a *local SMTP sink*.
No real LLM, SMTP, speech or avatar provider was contacted.

---

## 1. Previously missing functionality (found on inspection)

| Area | State before this phase |
|---|---|
| Login / register / forgot-password pages | Disabled stubs ("No actual auth — just validation demo"); submit buttons were `disabled` |
| Reset password / verify email pages | Did not exist |
| Auth APIs | Existed but sent **no email**, had **no rate limits**, stored verification tokens in **plaintext**, `AUTH_SECRET` fell back to a hard-coded value in production |
| Admin pages | Only the JWT was checked in middleware (no role check); `/admin` was protected by the API only |
| Text chat | No chat page, no message/stream endpoints, no conversation CRUD (only a `GET` list); character page "Text Chat" button was disabled "Coming Soon" |
| Conversations page | Static preview |
| Memory | Three helper functions only; no UI, no API, no user control |
| Admin personality editor | Did not exist (12 personalities were hard-coded) |
| Age gate | A text notice only. Nothing stored, nothing enforced |
| Moderation | None |
| Settings page | Disabled form, labelled "Authentication required" |

## 2. Features implemented

**Authentication** — register (DOB + terms), login, logout, forgot/reset password, email verification (+ resend), session expiry, protected user and admin routes (middleware **and** server-side layout guards), per-IP and per-email rate limits, constant-time-ish login (dummy bcrypt for unknown emails), duplicate-email responses indistinguishable from success, password reset revokes all sessions, verification/reset tokens stored as SHA-256 and single-use, `AUTH_SECRET` mandatory in production.

**Email** — SMTP via nodemailer (any provider). If SMTP is not configured nothing is "sent": the API/UI say so, and email verification is **not enforced** (otherwise nobody could ever sign up) unless `REQUIRE_EMAIL_VERIFICATION=true`.

**Age gate** — site-wide DOB overlay, DOB at registration, stored `birthDate`/`ageVerifiedAt`/`ageVerificationMethod='self_declared'`, server-side `AGE_REQUIRED` on chat, voice and avatar APIs, under-18 registration/declaration refused and remembered (account stays locked; retyping an adult date does not unlock it). **This is self-declaration, not verification** — see §6.

**AI text chat** — `/chat/[slug]`: streaming (SSE) and non-streaming, conversation list/create/delete, mode selector (per-character supported modes), history, character greeting (labelled as a scripted greeting), loading / error / retry states (draft is restored on failure), mobile drawer, AI-not-configured / age / email notices. Provider-independent through the existing `services/ai` layer. **If no real provider is configured the API returns `AI_NOT_CONFIGURED` (503); the dev adapter is never used for user chat and nothing is fabricated.** On provider failure the user message is discarded and an error is returned; nothing is invented.

**Memory** — opt-in (`memoryEnabled`, default off), per user **and** per character, entries created only by the user (Memory page or an explicit "remember that …" message), screened for sensitive data (emails, phones, card/ID numbers, passwords, street addresses, health/ID terms, minor cues), 300 chars, 50 per character, view/delete one/delete all, "forget everything" command. The prompt tells the model it may only claim to remember what is listed (and, when memory is off, that it remembers nothing). Short-term memory = last 20 messages of the conversation. No automatic extraction/summarisation exists.

**Moderation** — conservative rule-based layer: minor + sexual cue → blocked before the model (nothing stored); minor + roleplay-frame → blocked; self-harm → app-written crisis notice (no model call); unsafe model output → replaced before display/storage. Voice/avatar transcripts: only the minor+sexual category blocks. Log stores category/action only, never content.

**Admin personality editor** — `/admin/personalities`: all 12 characters, edit description / background / traits / speaking style / tone / interests / humor / behaviour / roleplay preferences / extra instructions / greeting / conversation modes; enable/disable; reset to defaults; prompt preview from **unsaved** edits; optional sample reply (only when a real provider is configured). Edits are stored as partial overrides over the built-in configs (defaults are never mutated; names, images, existing configs preserved). All free text is validated and screened (minor cues, instruction-override wording). Readiness badges per character (portrait, chat AI, voice, avatar). Disabling a character blocks chat, voice **and** avatar sessions.

**Also fixed / wired** — chat/voice/avatar now use the *resolved* personality (so admin edits apply everywhere); voice/avatar APIs gated by the same access rule; settings page made real (display name, bio, email-notification and memory toggles); character profile, dashboard cards and sidebar link to chat/memory; logout button in dashboard and admin shells; `Social login` stubs removed from the login page.

## 3. Files created / modified

**Created** — `src/lib/{access,age,age-cookies,client-api}.ts`; `src/services/{chat,moderation,email,admin}/…`; `src/services/ai/personality-store.ts`; `src/components/auth/{AgeGate,LogoutButton,RedirectIfSignedIn,VerifyEmailBanner}.tsx`; `src/app/(auth)/{reset-password,verify-email}/page.tsx`; `src/app/chat/[slug]/{page,ChatClient}.tsx`; `src/app/dashboard/{DashboardShell,memory/page}.tsx`; `src/app/admin/{AdminShell,personalities/page}.tsx`; API routes listed in §4; `prisma/migrations/20261119100000_phase081_auth_chat_memory/`; `tests/phase081/*`; this report.

**Modified** — `prisma/schema.prisma`, `prisma.config.ts`, `package.json` (+`nodemailer`), `.env.example`, `src/middleware.ts`, `src/lib/{auth,api-error,api-input,validations}.ts`, `src/services/ai/{memory,personalities,prompt-generator}.ts`, `src/services/avatar/{index,session}.ts`, `src/services/avatar/actions/{modes,safety,service}.ts`, `src/services/voice/{index,session}.ts`, auth pages (login/register/forgot-password/layout), `src/app/{layout.tsx,dashboard/layout.tsx,admin/layout.tsx}` (now server guards; the previous client layouts became `DashboardShell`/`AdminShell`), dashboard conversations/settings/characters pages, `src/app/characters/[slug]/page.tsx`, `src/config/site.ts`, `src/components/landing/SubscriptionPreviewSection.tsx`, avatar/voice API routes (access gate), `tests/phase07/helpers.mts`.

## 4. API endpoints

| Endpoint | Notes |
|---|---|
| `POST /api/auth/register` `login` `logout` `forgot-password` `reset-password` `verify-email` `resend-verification`; `GET /api/auth/me` | rewritten / new |
| `POST /api/age/declare` | anonymous gate (self-declared) |
| `POST /api/user/age` | signed-in declaration |
| `GET/POST /api/conversations` | list (`?characterSlug=`) / create |
| `GET/PATCH/DELETE /api/conversations/[id]` | owner only |
| `POST /api/conversations/[id]/messages` | non-streaming |
| `POST /api/conversations/[id]/messages/stream` | SSE: `user`, `delta`, `replace`, `done`, `error` |
| `GET/POST/DELETE /api/user/memories`, `DELETE /api/user/memories/[id]` | owner only |
| `PATCH /api/user/settings` | now includes `memoryEnabled` |
| `GET /api/admin/personalities`, `GET/PATCH/DELETE /api/admin/personalities/[slug]`, `POST …/preview` | admin only |
| Voice/avatar routes | now require age (+ email when enforced) |

## 5. Database changes

One additive migration, `20261119100000_phase081_auth_chat_memory`: `users.birth_date`, `age_verified_at`, `age_verification_method`; `account_settings.memory_enabled`; `character_personalities.overrides` (JSON) + `updated_by`; `conversations.mode`; new table `moderation_events` (no message content). Verified: applies to a **fresh** database together with the two earlier migrations, `migrate status` is up to date, `migrate diff` against the schema reports **no difference**.

## 6. Authentication & age-gating status

| | Status |
|---|---|
| Register / login / logout / forgot / reset / verify | **Working** (browser + API tested) |
| Email delivery | Code complete; **verified only against a local SMTP sink**. No real SMTP credentials were available |
| Email-verification enforcement | Active only when SMTP is configured or `REQUIRE_EMAIL_VERIFICATION=true` |
| Session expiry / revocation | Tested (expired row rejected, logout kills the server-side session, reset revokes all) |
| Admin protection | API: 401/403 tested on every personality route. Pages: server layout guard; a non-admin gets a redirect to `/dashboard` and **no admin UI is rendered**. Because the guard is in a layout, the HTTP status can be 200 with a client-side redirect instead of a 307 (anonymous users do get a real 307 from middleware) |
| **Age gating** | **Self-declared date of birth only.** It is a gate and an enforced server-side precondition, **not age verification**. No ID/document/face/credit-card provider is integrated. The under-18 *anonymous* block is a cookie and can be cleared by the visitor; for registered accounts an under-18 declaration is persisted and cannot be changed. `AGE_VERIFICATION_MODE=provider` is a reserved hook that blocks AI features (`AGE_VERIFICATION_UNAVAILABLE`) rather than pretending |
| Rate limiting | In-memory, **per server process**, keyed by `X-Forwarded-For` (spoofable unless behind a trusted proxy). Use a shared store (e.g. Redis) and a trusted proxy for multi-instance production |

## 7. AI chat & memory status

Chat works end-to-end **with a mock LLM**; with no provider it fails with `AI_NOT_CONFIGURED`. Reply quality, latency, cost and the model's actual adherence to the personality/safety prompt are **untested** (no real model). The moderation layer is rule-based and will both miss things and over-block; a provider moderation API is not integrated. Memory is user-created only; `Conversation.summary` is not used (no summarisation).

## 8. Personality editor status

Working (UI + API + 12 characters). Preview prompt works without a provider; sample replies need one (tested with the mock). Voice/avatar readiness badges report configuration only (no external calls): all 12 voice IDs are still unverified and no avatar provider is configured here.

## 9. Browser testing evidence (real Chromium, Playwright)

Run against the production build with the mock LLM + SMTP sink. **90/90 steps passed, 0 console/page errors.** Screenshots + JSON: `…/browser_evidence/phase081/` (artifact directory; `browser-results.json` lists every step).

Covered: landing + age gate (adult, under-18 block persists across reload); register validation → real registration → verification mail received in the sink → dashboard banner → chat refused until verified → verification link → banner gone; logout (session really ends); wrong/right login; forgot → reset mail → reset form → old password rejected, new works; discovery (12 characters, images load); profile → Text Chat link; chat streaming reply, history after reload, mode selector, blocked content error, provider-failure error with draft kept and successful retry, delete conversation; memory page (off by default, enable, save, sensitive note rejected, delete); conversations list; settings (save + reload persists); avatar page (consent screen) and voice page load; non-admin redirected from `/admin`; admin login, 12-character editor, edit + reload persistence, preview with mock sample reply, unsafe edit rejected, user sees edited greeting, disable → user sees "unavailable" → re-enable → reset.

**Real bugs found by the browser tests and fixed:** (1) chat crashed after the first send in current Chromium — `scrollIntoView()` returns a Promise there and was being returned from a React effect; (2) landing page overflowed horizontally on mobile (decorative blur not clipped); (3) admin pages overflowed on mobile (flex child without `min-w-0`); (4) admin mode checkboxes misstated the always-available games/entertainment modes.

**Not browser-tested:** the live avatar session (needs a Simli key; only the consent screen was loaded), the **spoken-command interface** (reachable only in a live session), actual microphone/voice capture, and any real provider. Firefox/Safari were not run.

## 10. Responsive results (Playwright viewport emulation: 1280 / 820 / 390 px)

For each width: no horizontal overflow (`scrollWidth ≤ clientWidth`) on 6 public pages, 8 user pages (dashboard, characters, conversations, memory, settings, chat, avatar, voice) and 4 admin pages; images load; chat composer and Send button inside the viewport (≥ 36 px tall); chat conversation drawer and dashboard menu open and work on tablet/mobile. All **passed after the fixes above**. This is emulation in one engine, not real devices.

## 11. TypeScript, build and test results (actual)

| Check | Result |
|---|---|
| `npx tsc --noEmit` | clean |
| `npx next build` | succeeds, 82 static pages generated (one pre-existing Turbopack file-tracing warning in `services/storage`; the `middleware` → `proxy` deprecation warning is known and unchanged) |
| Migrations | fresh-DB deploy OK; status up to date; no schema drift |
| `tests/phase081/services.test.mts` | 11 / 11 |
| `tests/phase081/api.test.mts` (HTTP, mock LLM + SMTP sink) | 32 / 32 |
| `tests/phase081/pw/browser.test.mjs` | 90 / 90 |
| Phase 07 + 08 regression (`tests/phase07`, `tests/phase08`) | 124 / 124 (run against the final build) |

Test coverage by topic: auth (validation, under-18, email delivery, hashed single-use tokens, duplicate email, login, logout replay, per-email rate limit, expiry, forgot/reset incl. session revocation and expired token, protected routes), age/access gating on chat/voice/avatar, conversation CRUD/ownership/validation, streaming, provider failure, usage logging, moderation (block/crisis/output replacement), chat rate limit, memory (opt-in, screening, isolation per user and per character, prompt wording, commands, cap), personality overrides (merge, validation, safety, reset, modes), disable-character enforcement, admin authorisation, and an all-12-characters check (profile page, portrait file, chat page, voice page, distinct prompt, readiness).

## 12. Remaining credentials and blockers

| Needed | Why |
|---|---|
| `AUTH_SECRET` (≥ 32 random chars) | mandatory in production |
| `SMTP_HOST`, `EMAIL_FROM` (+ `SMTP_PORT/USER/PASS`, `NEXT_PUBLIC_APP_URL`) | real verification / reset email; until set, email verification is not enforced |
| `OPENAI_API_KEY` **or** `ANTHROPIC_API_KEY` **or** `AI_PROVIDER_URL` (+key/model) | text chat (and voice/avatar replies) — without it chat returns `AI_NOT_CONFIGURED` |
| Age-verification vendor | **not integrated**; current gate is self-declared only. A legal/compliance decision is needed before launch |
| STT/TTS keys + verified voice IDs; `SIMLI_API_KEY` + avatar IDs | voice/avatar (unchanged from Phases 06–07.1) |
| Shared rate-limit store + trusted proxy | multi-instance deployments |

Other known gaps: self-service account deletion is not implemented (settings page says so); Stripe/subscription pages remain "Coming Soon" as before; moderation is rule-based only; no automated mobile-device testing.
