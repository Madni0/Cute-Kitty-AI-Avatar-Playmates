# Phase 07 — Real-Time Avatar Provider Evaluation

Date: 2026-11-18. Author: engineering (AI-assisted).

## How to read this document

Evidence is graded. **Nothing here comes from a live account or a paid trial.**

| Grade | Meaning |
| --- | --- |
| **VERIFIED-SDK** | Read directly from the installed `simli-client@3.2.0` package (typings, README, compiled JS) in this repository. |
| **REPORTED** | Stated by web search results (vendor pages or third-party summaries) in this session. Not independently confirmed against the vendor's current docs. Treat as a lead, not a fact. |
| **UNKNOWN** | Not established. Must be confirmed with the vendor before commercial commitment. |

All pricing figures are **REPORTED or UNKNOWN**. Do not use them for budgeting. Confirm on each vendor's pricing page and in a sales conversation.

## Product requirement that drives the choice

Cute Kitty already has its own conversation stack: a per-character personality engine with memory (Phase 05) and a speech pipeline, STT → LLM → TTS with per-character voices (Phase 06). The avatar must **render the output of that stack**, not replace it. A provider that owns the LLM/STT/TTS loop would duplicate or bypass our personality, memory and safety controls.

So the key question is: *can we push our own audio into the provider and get lip-synced live video back?*

## Comparison

| | Simli | HeyGen LiveAvatar (formerly Interactive Avatar) | Tavus CVI | D-ID Agents |
| --- | --- | --- | --- | --- |
| Accepts our own audio (audio-in / video-out) | **Yes** — `sendAudioData(Uint8Array)`; 16-bit PCM, 16 kHz, mono (VERIFIED-SDK) | REPORTED: "LITE mode" = bring your own LLM/agent stack. Audio-input details UNKNOWN | UNKNOWN for raw audio injection. REPORTED as a full pipeline (PAL + Face + Voice) | REPORTED as a managed pipeline (LLM + STT + TTS). Raw audio injection UNKNOWN |
| Server-side session creation | **Yes** — `generateSimliSessionToken({apiKey, config})` → `POST https://api.simli.ai/compose/token`, header `x-simli-api-key` (VERIFIED-SDK) | REPORTED: backend mints a session token; endpoint payload UNKNOWN | REPORTED: `POST /v2/conversations` returns `conversation_url` | REPORTED: client key / agent id with `@d-id/client-sdk` |
| Browser connection | **`simli-client`** `SimliClient(token, video, audio, iceServers\|null)`, `start()`, `stop()`; transports `livekit` (default) or `p2p`; built-in retry (VERIFIED-SDK) | REPORTED: `@heygen/liveavatar-web-sdk` | REPORTED: embed `conversation_url` (WebRTC/iframe) | REPORTED: `@d-id/client-sdk` |
| Interruption | **`ClearBuffer()`** drops queued audio; `sendAudioDataImmediate()` (VERIFIED-SDK) | UNKNOWN | UNKNOWN | UNKNOWN |
| Speaking state events | `speaking` / `silent` events (VERIFIED-SDK) | UNKNOWN | UNKNOWN | UNKNOWN |
| Facial-expression / gesture control | **None exposed** in the SDK. Only camera, background, foreground (Trinity-2) (VERIFIED-SDK) | UNKNOWN | UNKNOWN | UNKNOWN |
| Custom avatar from our character images | REPORTED (third-party): single photo → avatar on a paid plan. Must be confirmed in the Simli dashboard | UNKNOWN | REPORTED: image-to-replica exists | UNKNOWN |
| Pricing | REPORTED (third-party, **not official**): ~US$0.005–0.01 / min depending on plan; free tier ~50 min/month. **Unverified** | UNKNOWN | REPORTED: tiered monthly fee + per-minute. Figures unverified | REPORTED: credit based. Figures unverified |
| Commercial licensing / content policy | **UNKNOWN — must be confirmed** (see Blockers) | UNKNOWN | UNKNOWN | UNKNOWN |

## Recommendation

**Provisional recommendation: Simli**, for architectural fit only.

Reasons, in order of weight:

1. It is an audio-in / video-out renderer. Our existing personality, memory, safety and voice pipeline drives it unchanged. (VERIFIED-SDK)
2. Interruption (`ClearBuffer`), speaking events, and server-side token minting with `maxSessionLength` / `maxIdleTime` are all in the shipped SDK, which maps directly onto our session-security requirements. (VERIFIED-SDK)
3. The SDK includes connection retry. (VERIFIED-SDK)

This is **not** a final selection. It is conditional on all of the following, none of which have been done:

- A written confirmation from Simli that the **characters' content category is permitted** under their acceptable-use policy and terms (several characters are lingerie/glamour themed adults).
- Confirmation that custom avatars can be created from our own character images, and under what licence terms.
- A real end-to-end test with a paid or trial API key: first-frame time, lip-sync quality, interruption, reconnect.
- A real price quote. The figures above are not official.

**HeyGen LiveAvatar (LITE mode) is the most likely credible alternative** and should be quoted in parallel. Tavus and D-ID are designed around managed conversation pipelines, which is a poorer fit unless they can accept our audio and our LLM output; that is UNKNOWN.

## Known limitation shared with the selected provider

Simli's SDK exposes **no facial-expression or gesture controls**. Emotion metadata from Phase 05 therefore cannot drive avatar facial expression with Simli. The UI shows the detected tone as text only. Any claim of emotion-driven facial animation requires a different provider or provider feature that has been verified.

## Provider adapter architecture

`src/services/avatar/providers/` defines a provider interface. Simli is implemented against the verified SDK. HeyGen, Tavus and D-ID are registered as **not implemented**: they return `PROVIDER_NOT_IMPLEMENTED`, because their endpoints were not verified. They must not be implemented from memory. Adding a provider means implementing the interface and its browser connector, then registering it.

## Official documentation to consult before commitment

- Simli: https://docs.simli.com and the `simli-client` npm package (README and typings were read for this evaluation).
- HeyGen LiveAvatar: https://docs.liveavatar.com
- Tavus: https://docs.tavus.io
- D-ID: https://docs.d-id.com

The search tool returned redirected summaries rather than the documentation pages themselves, so these URLs have not been read in full here.
