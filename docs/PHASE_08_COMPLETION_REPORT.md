# Phase 08 — Live Spoken Commands & Interactive Avatar Actions: Completion Report

Date: 2026-11-18. Phase 09 was not started.

## Summary

A spoken-command and action system now sits between speech recognition and the AI reply. User speech is interpreted into whitelisted, validated actions; every action is checked against what the avatar provider **actually declares it can do**; and the AI is told exactly what did and did not happen so it never claims an animation that did not occur.

**Important reality check:** with the only implemented provider (Simli), **no facial expression, hand gesture or head movement can be performed**, because the Simli SDK exposes no such control. Those requests are recognised, logged, refused honestly, and the character answers in words. The actions that *can* reach the avatar are stop-speaking and camera zoom, and both are unproven against a live service (no credentials). Everything conversational (modes, mood, pace, stories, games, roleplay, introductions) works through the existing personality/voice pipeline.

## 1. Features implemented

- **Command interpreter** (`actions/interpreter.ts`): deterministic and rule-based (no LLM, no code execution). Handles clause splitting ("wave hello and tell me a funny story"), polite/indirect framing ("can you…", "I'd like you to…"), addressing the character by name, negation ("don't smile"), non-commands ("he waved at me", "what is a wave?"), "again/another one", relative pace, and a games-mode guard (a bare "smile" during a guessing game is a guess, not a command).
- **Action registry** (`actions/registry.ts`): 18 actions, strict zod schemas, documented params.
- **Provider capability declarations**: every adapter declares all six capabilities with an evidence grade; the executor consults them.
- **Pure executor** (`actions/executor.ts`): validation → admin switch → rate limit → provider capability → character support → outcome, state change and prompt directives.
- **Session state** persisted per session (mode, mood, pace, roleplay scenario, game, last action) so everything survives turns and resume.
- **Six interaction modes**: Normal, Storytelling, Roleplay, Interactive games, Learning and questions, Entertainment. Spoken or via a selector. History is kept across switches.
- **Character-specific behaviour**: mode support follows each character's existing `conversationModes`; the persona's own prompt shapes every reply. Personality configs are not modified (verified by test).
- **Safety**: strict param validation, sanitised free text, age-cue and prompt-injection screening of roleplay scenarios and story topics, rate limits, session ownership checks. User speech can only resolve to registry ids.
- **Audit log** of every recognised action and its real outcome; browser reports back what happened to dispatched commands.
- **UI**: mode selector, mood/pace chips, command indicator with honest status, processing indicator, interrupt control, action lines in history, "What can I say?" list showing what works on *this* avatar.
- **Admin**: `/admin/avatar-actions`.

## 2. Files

**Created**
- `src/services/avatar/actions/`: `registry.ts`, `interpreter.ts`, `executor.ts`, `modes.ts`, `safety.ts`, `settings.ts`, `service.ts`, `admin.ts`, `index.ts`
- `src/app/api/avatar/actions/execute/route.ts`, `src/app/api/avatar/actions/report/route.ts`, `src/app/api/admin/avatar-actions/route.ts`
- `src/app/admin/avatar-actions/page.tsx`
- `prisma/migrations/20261119000000_phase08_avatar_actions/migration.sql`
- `tests/phase08/` (4 suites)

**Modified**
- `src/services/avatar/index.ts` (turn pipeline), `session.ts` (state/support snapshot on start/resume), `types.ts`, `providers/{types,simli,unimplemented,index}.ts` (capabilities)
- `src/services/ai/personalities.ts` (two new prompt-mode names added to the type; **no personality values changed**), `prompt-generator.ts` (two mode descriptions + optional live-session directives section; output is byte-identical when no action context is supplied, tested)
- `src/services/voice/{types,index,tts}.ts` (optional per-turn extras, pace multiplier, `resolveTTSProvider`, `ttsHonorsRate`)
- `src/hooks/useAvatarConversation.ts`, `src/components/avatar/AvatarVideoCallScreen.tsx`, `src/app/admin/layout.tsx`, `prisma/schema.prisma`, `tests/phase07/helpers.mts`

## 3. APIs and database

| Endpoint | Purpose |
| --- | --- |
| `POST /api/avatar/actions/execute` | Structured UI action (e.g. mode selector). Same validation/capability/admin checks as speech. Rate-limited (429). |
| `POST /api/avatar/actions/report` | Browser reports `executed`/`failed` for a dispatched client command. Owner only, once. |
| `GET/PUT /api/admin/avatar-actions` | Registry, compatibility matrix, usage, errors; enable/disable. |
| `POST /api/avatar/turn` (existing) | Now returns `actions`, `interaction`, `commandDetected`, `responseSkipped`. |
| `POST /api/avatar/session` (existing) | Now also returns `interaction`, `actionSupport`, `supportedModes`. |

Database (additive migration, applied and verified on PostgreSQL 18): `avatar_action_logs` (one row per recognised action with real status, FK to the session, cascade) and `avatar_action_settings` (admin switches; a row can only disable). Mode/mood/pace live in the existing `avatar_sessions.metadata`.

## 4. Action registry

| Id | Kind | Needs capability | Params | Notes |
| --- | --- | --- | --- | --- |
| `expression.set` | physical | expression_control | expression (8 values) | |
| `gesture.wave` / `thumbs_up` / `clap` | physical | gesture_control | none | |
| `head.move` | physical | head_movement_control | movement: nod/shake/tilt | |
| `view.camera` | physical | camera_control | zoom: in/out/reset | runs in browser via SDK |
| `control.stop_speaking` | session control | voice_interruption | none | runs in browser via SDK |
| `greeting.hello` / `goodbye` | conversational | none | none | goodbye does not end the session |
| `mood.set` | conversational | none | mood (7 values) | wording + TTS emotion hint, not face |
| `voice.pace` | conversational | none | slower/faster/normal | playback speed only if TTS supports it |
| `mode.set` | conversational | none | mode (6 values) | character support enforced |
| `activity.story` / `joke` / `fun_fact` / `introduce` | conversational | none | optional topic (story) | one-off, mode unchanged |
| `activity.game` | conversational | none | optional game | switches to games mode |
| `activity.roleplay` | conversational | none | optional scenario | safety-screened; roleplay mode |

Unknown action ids, extra params, and out-of-range values are rejected with `rejected_invalid`. Outcome statuses: `applied`, `partial`, `dispatched`, `executed`/`failed` (client-reported), `unsupported_by_provider`, `unsupported_by_character`, `disabled`, `rejected_invalid`, `rejected_safety`, `rate_limited`.

## 5. Provider capability support

Evidence grades: **sdk_typings** = present in the installed SDK's type definitions, *not* exercised live; **not_documented** = the SDK exposes no such control; **unverified_provider** = provider not implemented.

| Capability | Simli | HeyGen / Tavus / D-ID |
| --- | --- | --- |
| expression_control | no (not_documented) | no (unverified) |
| gesture_control | no (not_documented) | no (unverified) |
| head_movement_control | no (not_documented) | no (unverified) |
| camera_control | yes (sdk_typings; Trinity-2 faces only, per the typings) | no (unverified) |
| voice_interruption | yes (sdk_typings, `ClearBuffer()`) | no (unverified) |
| provider_conversation_control | no (we own the conversation) | no (unverified) |

Two further rules keep claims honest: a declared capability with **no executor wired in this app** is still reported as unsupported; and admin settings can only disable. The admin API refuses to "enable" an action a provider does not support.

## 6. Tests

All run against a real PostgreSQL 18 (throwaway). Provider HTTP is **mocked** where marked; no real provider was ever contacted.

| Suite | Result | Real / mocked |
| --- | --- | --- |
| `interpreter` (examples, variations, negation, non-commands, injection, fuzz, context) | **14/14** | pure code |
| `actions.unit` (registry, validation, capabilities, executor, modes, pace, safety, all 12 characters) | **28/28** | pure code |
| `actions.pipeline` (full turn pipeline, state, logs, UI actions, ownership, admin, rate limit, failures, all 12 characters) | **21/21** | real DB; OpenAI and Simli HTTP **mocked** |
| `actions.http` (production server: auth, validation, ownership, report, rate limit, admin rules) | **8/8** | real server + DB; no provider |
| Phase 07.1 regression (4 suites) | **53/53** | unchanged results |

Total **124/124**. The tests found three real defects that were fixed: addressing a character by one word of her name ("Kitty") was not recognised, "go back to normal speed" was not recognised, and the first draft of a unit test wrongly assumed a persona name. They also cover: unsupported physical actions are never marked executed; the system prompt for an unsupported action says "did NOT happen"; refused mode switches leave the mode unchanged; one user cannot act on or report another user's session; reports finalise once; throttled actions don't break the reply.

## 7. TypeScript and production build

- `tsc --noEmit`: **0 errors**.
- `next build`: **success**, 87 routes (new: `/admin/avatar-actions`, `/api/admin/avatar-actions`, `/api/avatar/actions/execute`, `/api/avatar/actions/report`). The pre-existing Turbopack warning about `fs.readdir` in `services/storage` is unchanged.

## 8. Features that require real provider credentials (untested)

- Stop-speaking and camera zoom reaching a live Simli avatar. The browser code that calls `ClearBuffer()` / `setCamera()` has never run against Simli. For camera, "executed" means *sent and not refused by the provider within 2 s*; the SDK returns nothing to confirm it visibly.
- Whether the face used for a character is a Trinity-2 face (needed for camera control per the typings).
- Any behaviour of the real STT, LLM or TTS providers (only mocked HTTP was exercised).
- Any latency measurement. None was taken.

## 9. Remaining limitations

1. **No physical avatar actions on Simli** (expression, gesture, head). Honest by design; needs a different provider or a provider feature that is verified.
2. **Interpreter is English-only, rule-based.** Unusual phrasing falls through to ordinary conversation; the LLM sees the user's full words and may respond to them, but is instructed not to claim physical actions.
3. **Pace** changes playback speed only for OpenAI TTS; other TTS providers get prompt-level pacing only and the UI says so (`partial`).
4. **Mood** affects wording and a TTS emotion hint, not the face.
5. **Safety screening is a keyword screen**, not a moderation system, and there is **no age verification** (only the 18+/fictional-adult notice). All characters are described as fictional adults.
6. A bare "stop talking" produces no reply and no history entry (it is logged in the action log).
7. Mode support reads the **static** personality configs, like the existing voice pipeline; edits to personality records in the database would not affect it.
8. Rate limiting is in-memory per process.
9. The browser UI was **not rendered or tested in a browser** (the login pages are still stubs and block sign-in), so responsive layout is unverified.
10. The `/voice` (audio-only) pages are not connected to the action engine; it is wired into the avatar pipeline only.

## 10. Pre-existing gaps found while working (not caused by Phase 08)

- **Phase 05 was only partly delivered.** The text chat page, the conversation and memory endpoints, and the admin personality editor were never built (that workflow stopped on a quota error and I did not notice). Only the personality registry, prompt generator, emotion module and AI provider layer exist. The Phase 06 and 07 reports did not mention this.
- Login, register and forgot-password pages are still non-functional stubs (reported in Phase 07.1).
