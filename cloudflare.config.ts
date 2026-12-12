import { bindings, defineConfig, defineWorker } from "cf/config";

// Cloudflare Workers configuration for Cute Kitty (vinext).
//
// Before the first deploy:
//   1. Create the R2 bucket:   npx cf r2 buckets create cute-kitty-uploads   (or in the dashboard)
//   2. Create the D1 database: npx cf d1 create cute-kitty-db   (or in the dashboard), then put its
//      id below in place of the placeholder.
//   3. Set each secret below with:   npx cf secret put <NAME> --worker cute-kitty
//      At minimum: AUTH_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD. Add provider keys as you configure them.
// See CLOUDFLARE_DEPLOY.md for the full walkthrough (including applying migrations/seed data to D1).
//
// Locally (`npm run dev:vinext` / `vite preview`), values come from `.dev.vars` instead — copy
// `.env.example` to `.dev.vars` and fill it in (never commit `.dev.vars`).
export default defineConfig({
  worker: defineWorker({
    name: "cute-kitty",
    entrypoint: "vinext/server/fetch-handler",
    compatibilityDate: "2026-12-12",
    // Needed for Buffer, node:crypto, node:path and process.env.
    compatibilityFlags: ["nodejs_compat"],
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
    },
    env: {
      ASSETS: bindings.assets(),
      // Admin character media + private profile pictures.
      UPLOADS: bindings.r2({ name: "cute-kitty-uploads" }),
      // Database. Replace the id with your own D1 database's id (from `npx cf d1 create` or the
      // dashboard). Locally, `vite dev`/`vite preview` auto-provision a local D1 — no connection
      // string needed.
      DB: bindings.d1({ id: "095eb633-ebea-4d05-90c1-95d4cb4aac1c", name: "cute-kitty-db" }),

      // ---- App secrets (process.env.<NAME> at runtime; read from Worker secrets in prod, .dev.vars locally) ----
      AUTH_SECRET: bindings.secret(),
      ADMIN_EMAIL: bindings.secret(),
      ADMIN_PASSWORD: bindings.secret(),
      CRON_SECRET: bindings.secret(),

      // AI chat
      OPENAI_API_KEY: bindings.secret(),
      AI_PROVIDER_URL: bindings.secret(),
      AI_PROVIDER_KEY: bindings.secret(),
      AI_PROVIDER_MODEL: bindings.secret(),
      AI_BACKEND_URL: bindings.secret(),

      // Voice (STT/TTS)
      ELEVENLABS_API_KEY: bindings.secret(),
      DEEPGRAM_API_KEY: bindings.secret(),
      CARTESIA_API_KEY: bindings.secret(),

      // Live avatar video
      SIMLI_API_KEY: bindings.secret(),
      SIMLI_API_BASE_URL: bindings.secret(),
      HEYGEN_API_KEY: bindings.secret(),
      TAVUS_API_KEY: bindings.secret(),
      DID_API_KEY: bindings.secret(),
      WEBRTC_SIGNALING_URL: bindings.secret(),

      // Email (SMTP)
      SMTP_HOST: bindings.secret(),
      SMTP_PORT: bindings.secret(),
      SMTP_SECURE: bindings.secret(),
      SMTP_USER: bindings.secret(),
      SMTP_PASS: bindings.secret(),
      EMAIL_FROM: bindings.secret(),

      // Payments (not implemented yet, but wired for later)
      STRIPE_SECRET_KEY: bindings.secret(),
      STRIPE_PUBLISHABLE_KEY: bindings.secret(),
      STRIPE_WEBHOOK_SECRET: bindings.secret(),

      // Plain (non-secret) config
      NEXT_PUBLIC_APP_NAME: bindings.text("Cute Kitty"),
      NEXT_PUBLIC_APP_URL: bindings.text(process.env.NEXT_PUBLIC_APP_URL ?? "https://example.workers.dev"),
      REQUIRE_EMAIL_VERIFICATION: bindings.text("true"),
      AGE_VERIFICATION_MODE: bindings.text("self_declared"),
      AVATAR_MAX_SESSION_SECONDS: bindings.text("1800"),
      AVATAR_MAX_IDLE_SECONDS: bindings.text("120"),
      AVATAR_HEARTBEAT_INTERVAL_SECONDS: bindings.text("20"),
      AVATAR_HEARTBEAT_TIMEOUT_SECONDS: bindings.text("60"),
      AVATAR_COST_PER_MINUTE_USD: bindings.text("0"),
    },
  }),
});
