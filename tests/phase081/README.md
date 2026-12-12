# Phase 08.1 tests

Everything here runs against a **throwaway PostgreSQL** and a **local harness**. The mock LLM and the SMTP sink are
test doubles, not real providers: results prove our code's behaviour, not any vendor's.

| File | What it covers | Needs the stack? |
|---|---|---|
| `services.test.mts` | age maths, access rule, email-not-configured behaviour, memory screening/commands, moderation, prompt wording, personality overrides, AI-not-configured | no |
| `api.test.mts` | auth (register / verify / login / logout / forgot / reset / expiry / rate limits), age gating, conversation CRUD + streaming, ownership, moderation, memory, admin personality editor, character disable, all 12 characters | yes |
| `pw/browser.test.mjs` | real Chromium (Playwright): full user + admin flows and responsive checks at 1280 / 820 / 390 px | yes |

## Run

```powershell
# 1. throwaway Postgres (see tests/phase07/README.md) and:
$env:DATABASE_URL='postgresql://postgres:testpw@127.0.0.1:54329/ck_test'
npx prisma migrate deploy
npx tsx tests/phase081/seed.mts            # 12 characters + admin@ck.test

# 2. in-process tests
npx tsx --test tests/phase081/services.test.mts

# 3. production build + local stack (mock LLM :4401, SMTP sink :4402/:4403, Next :3121)
npx next build
cd tests/phase081/pw; npm install; npx playwright install chromium
node stack.mjs                             # leave running

# 4. HTTP + browser tests (in another shell)
npx tsx --test tests/phase081/api.test.mts
$env:EVIDENCE_DIR='path\to\screenshots'; node browser.test.mjs
```

The login limiter allows 8 attempts per email per 10 minutes; restart `stack.mjs` between full runs
(the admin account is logged in several times).

## Phase 09

Phase 09 tests reuse the same stack: `tests/phase09/{services,api}.test.mts` (run with `npx tsx --test`) and `tests/phase081/pw/browser09.test.mjs` (Playwright). Profile pictures written during tests land in `data/avatars/`; delete that folder afterwards.

