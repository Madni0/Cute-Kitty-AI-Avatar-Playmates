# Phase 07 tests

Run against a **throwaway local PostgreSQL** (embedded-postgres, data dir deleted on each start). Nothing here talks to a real avatar, LLM, STT or TTS provider; provider HTTP is mocked where noted in each test title.

## One-time setup

```powershell
cd tests/phase07/pg
npm install            # downloads PostgreSQL binaries (needs network)
cd ../../..
```

## Run

```powershell
# 1. start the test database (leave running; prints PG_READY ...)
node tests/phase07/pg/server.mjs

# 2. in another shell
$env:DATABASE_URL = 'postgresql://postgres:testpw@127.0.0.1:54329/ck_test'
npx prisma migrate deploy --config tests/phase07/prisma.test.config.ts
npx tsx --test tests/phase07/registry-provider.test.mts
npx tsx --test tests/phase07/session.db.test.mts
npx tsx --test tests/phase07/pipeline.mock.test.mts
npm run build
npx tsx --test tests/phase07/api.http.test.mts      # needs the production build; starts its own server on :3111
```

## What each file covers

| File | Real | Mocked |
| --- | --- | --- |
| `registry-provider.test.mts` | registry, files on disk, adapter behaviour with no credentials | Simli HTTP (`fetch`) |
| `session.db.test.mts` | sessions, allowance, concurrency, expiry, abandonment, billing, isolation on real PostgreSQL | Simli HTTP |
| `pipeline.mock.test.mts` | our STT→personality→TTS wiring, gates, persistence | OpenAI + Simli HTTP |
| `api.http.test.mts` | production Next server, auth, validation, authz, admin, rate limit, real PostgreSQL | none (provider is simply unconfigured) |

`index-toggle.mts` is a mutation check: drop the one-active-session index, rerun `session.db.test.mts`, and the concurrency tests must fail.
