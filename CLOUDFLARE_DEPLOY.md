# Deploying Cute Kitty to Cloudflare Workers

This project now has a Cloudflare Workers build (via [vinext](https://github.com/cloudflare/vinext), which
runs Next.js on Vite/Workers) alongside the original Node/`next` setup. The Node setup (`npm run dev`,
`npm run build`, `npm start`) still works unchanged; the `*:vinext` scripts are the Cloudflare path.

## What changed for Cloudflare

- **File storage** (admin character media, user profile pictures) moved from the local filesystem
  (`public/uploads/`, `data/avatars/`) to an **R2 bucket**, bound as `UPLOADS`
  (`src/services/storage/index.ts`, `src/services/account/index.ts`). Admin media is served again at the
  same `/uploads/<path>` URLs, now from `src/app/uploads/[...path]/route.ts`.
- **Database**: switched from PostgreSQL to **Cloudflare D1** (serverless SQLite), bound as `DB`
  (`src/lib/db.ts`, `src/lib/cf-env.ts`), using Prisma's `@prisma/adapter-d1` driver adapter. The Prisma
  schema's `datasource` is `sqlite`, and array-typed columns (`Character.tags`,
  `CharacterPersonality.traits`/`interests`/`conversationModes`, `UserPreferences.preferredModes`) are
  stored as Prisma `Json` columns (SQLite has no native array type) — Prisma still serializes/deserializes
  them as real JS arrays transparently, no app code needed to know this.
- **Environment variables** are declared one by one in `cloudflare.config.ts` as Worker bindings
  (`bindings.secret()` / `bindings.text()`), because Workers don't read an arbitrary `.env` file in
  production — only `.dev.vars` locally. If you add a new env var the app reads, add it to
  `cloudflare.config.ts` too.
- Two bug fixes needed for Workers specifically (would otherwise silently break only in production):
  - `src/app/api/auth/login/route.ts` computed a dummy bcrypt hash at module load time; Workers run
    top-level module code outside request scope, where `crypto.getRandomValues()` isn't available, so it's
    now computed lazily on first request.
  - `src/lib/api-helpers.ts` only logged unexpected API errors in `NODE_ENV === 'development'`; Workers are
    always `production`, so this now always logs (visible with `npx cf workers tail` or in Workers Logs).

## One-time setup

1. **Install and authenticate the Cloudflare CLI** (already added as a dependency):
   ```bash
   npx cf auth login
   ```
2. **Create the R2 bucket** for uploads (needs R2 enabled once on your account — Dashboard → R2 → accept
   terms — this can't be done via API/CLI the first time):
   ```bash
   npx cf r2 buckets create cute-kitty-uploads
   ```
3. **Create the D1 database** and put its id into `cloudflare.config.ts`'s `DB` binding (already set to
   `095eb633-ebea-4d05-90c1-95d4cb4aac1c` / `cute-kitty-db` for this project — only recreate if you need a
   fresh database):
   ```bash
   npx cf d1 create cute-kitty-db
   ```
4. **Apply the schema migration and seed data** to the real/remote D1 database. `cf d1 query` has no
   `--file` flag, so pass the SQL as a single `--sql` string with comments stripped (comment lines starting
   `-- ` are parsed as CLI flags otherwise):
   ```bash
   npx cf d1 query cute-kitty-db --sql "$(grep -v '^-- ' prisma/migrations/0001_init/migration.sql)"
   npx cf d1 query cute-kitty-db --sql "$(cat prisma/seed.sql)"
   ```
   (`npx tsx prisma/seed.ts` regenerates `prisma/seed.sql` from `OFFICIAL_CHARACTERS` — it only writes a
   SQL file, it does not connect to any database itself, since D1 isn't reachable from plain Node outside
   a Worker.) Alternatively, paste the same SQL into the D1 console in the Cloudflare dashboard.
5. **Set secrets** (anything your deployment actually uses — at minimum these three):
   ```bash
   npx cf secret put AUTH_SECRET --worker cute-kitty      # long random string
   npx cf secret put ADMIN_EMAIL --worker cute-kitty
   npx cf secret put ADMIN_PASSWORD --worker cute-kitty
   ```
   Add more as you configure real providers: `OPENAI_API_KEY`, `SIMLI_API_KEY`, `SMTP_HOST`/`SMTP_USER`/
   `SMTP_PASS`/`EMAIL_FROM`, etc. — see the full list already declared in `cloudflare.config.ts`.
6. **Edit `NEXT_PUBLIC_APP_URL`** in `cloudflare.config.ts` to your real `*.workers.dev` URL or custom domain
   before deploying (it's a plain Worker var, baked in at deploy time).

## Deploy

```bash
npm run deploy:vinext
```

This runs `prisma generate` (for the Workers-targeted Prisma client) and then `vinext-cloudflare deploy`,
which builds and deploys the Worker.

**Connecting via GitHub instead:** once the repo is on GitHub, you can also go to Workers & Pages →
Create → **Connect to Git** in the Cloudflare dashboard and point it at this repo. Cloudflare will then
build and deploy automatically on every push, using the same `cloudflare.config.ts`. The build command is
`npx cf build` and the deploy command is `npx cf deploy --prebuilt`; `package.json` has a `postinstall:
prisma generate` script so the generated Prisma client exists before the build runs. Don't use the
dashboard's plain "Upload assets" drag-and-drop flow — that's for static files only and doesn't run a
build, so it can't deploy this app.

## Local testing against the Workers runtime

```bash
cp .env.example .dev.vars   # fill in AUTH_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD at minimum
npm run build:vinext
npm run start:vinext        # vite preview — serves the built Worker locally
```

The Cloudflare Vite plugin auto-provisions a local Miniflare-backed D1 SQLite file under
`.cloudflare/state/v3/d1/miniflare-D1DatabaseObject/<hash>.sqlite` the first time you run `vite dev` or
`vite preview` — no manual local database setup is needed for the app to boot. To seed that local file,
run the two SQL files (`prisma/migrations/0001_init/migration.sql`, `prisma/seed.sql`) against it with any
SQLite tool (e.g. Python's built-in `sqlite3` module, or the `sqlite3` CLI if installed) once it exists.

## Known limitations of this port

- **`npx tsc --noEmit` now reports type errors** in about a dozen files that call `response.json()` or
  `request.json()` without a generic/schema (Workers' built-in `Response`/`Request` types return `unknown`
  there instead of `any`). The app runs correctly — this was confirmed with live requests (register, login,
  avatar upload/download through R2, character listing, favorites, and an admin personality update that
  writes to the `Json`-typed `traits`/`interests` columns) — but these call sites would benefit from
  explicit types or `zod` parsing. Not fixed in this pass; flagged here so it isn't mistaken for a new
  runtime bug.
- SMTP email, AI chat, voice and avatar-video providers are still unconfigured by default (same as on
  Node) — add the corresponding secrets once you have real provider accounts.
- Payments/Stripe remain unimplemented (unchanged from before this port).
