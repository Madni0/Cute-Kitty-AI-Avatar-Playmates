# Deploying Cute Kitty to Cloudflare Workers

This project now has a Cloudflare Workers build (via [vinext](https://github.com/cloudflare/vinext), which
runs Next.js on Vite/Workers) alongside the original Node/`next` setup. The Node setup (`npm run dev`,
`npm run build`, `npm start`) still works unchanged; the `*:vinext` scripts are the Cloudflare path.

## What changed for Cloudflare

- **File storage** (admin character media, user profile pictures) moved from the local filesystem
  (`public/uploads/`, `data/avatars/`) to an **R2 bucket**, bound as `UPLOADS`
  (`src/services/storage/index.ts`, `src/services/account/index.ts`). Admin media is served again at the
  same `/uploads/<path>` URLs, now from `src/app/uploads/[...path]/route.ts`.
- **Database**: Prisma now has a second, Workers-compatible client build (`generator client { runtime =
  "cloudflare" }` in `prisma/schema.prisma`, output `src/generated/prisma`), used through a **Hyperdrive**
  binding so Postgres connections are pooled outside the Worker (`src/lib/db.ts`). A plain Node client
  (`src/generated/prisma-node`) is still generated for `prisma/seed.ts`, which you run from your own machine,
  not from the Worker.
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
2. **Create the R2 bucket** for uploads:
   ```bash
   npx cf r2 buckets create cute-kitty-uploads
   ```
3. **Create a Hyperdrive config** pointing at your PostgreSQL database (Neon, Supabase, Railway, RDS, a
   VM — anything reachable from Cloudflare's network), then put its id into `cloudflare.config.ts`
   (replace the `00000000...` placeholder in the `HYPERDRIVE` binding):
   ```bash
   npx cf hyperdrive create cute-kitty-db --connection-string="postgresql://user:pass@host:5432/db"
   ```
4. **Set secrets** (anything your deployment actually uses — at minimum these three):
   ```bash
   npx cf secret put AUTH_SECRET --worker cute-kitty      # long random string
   npx cf secret put ADMIN_EMAIL --worker cute-kitty
   npx cf secret put ADMIN_PASSWORD --worker cute-kitty
   ```
   Add more as you configure real providers: `OPENAI_API_KEY`, `SIMLI_API_KEY`, `SMTP_HOST`/`SMTP_USER`/
   `SMTP_PASS`/`EMAIL_FROM`, etc. — see the full list already declared in `cloudflare.config.ts`.
5. **Run the database migrations** from your own machine (not from the Worker):
   ```bash
   DATABASE_URL="postgresql://user:pass@host:5432/db" npx prisma migrate deploy
   DATABASE_URL="postgresql://user:pass@host:5432/db" npx tsx prisma/seed.ts   # seeds the 12 characters + admin user
   ```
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
build and deploy automatically on every push, using the same `cloudflare.config.ts`. Don't use the
dashboard's plain "Upload assets" drag-and-drop flow — that's for static files only and doesn't run a
build, so it can't deploy this app.

## Local testing against the Workers runtime

```bash
cp .env.example .dev.vars   # fill in AUTH_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD, DATABASE_URL at minimum
npm run build:vinext
npm run start:vinext        # vite preview — serves the built Worker locally
```

## Known limitations of this port

- **`npx tsc --noEmit` now reports type errors** in about a dozen files that call `response.json()` or
  `request.json()` without a generic/schema (Workers' built-in `Response`/`Request` types return `unknown`
  there instead of `any`). The app runs correctly — this was confirmed with live requests (register, login,
  avatar upload/download through R2, character listing) — but these call sites would benefit from explicit
  types or `zod` parsing. Not fixed in this pass; flagged here so it isn't mistaken for a new runtime bug.
- SMTP email, AI chat, voice and avatar-video providers are still unconfigured by default (same as on
  Node) — add the corresponding secrets once you have real provider accounts.
- Payments/Stripe remain unimplemented (unchanged from before this port).
