-- CreateTable
CREATE TABLE "avatar_action_logs" (
    "id" UUID NOT NULL,
    "session_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "character_id" UUID NOT NULL,
    "action_id" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "params" JSONB,
    "matched" TEXT,
    "message" TEXT,
    "error" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "avatar_action_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "avatar_action_settings" (
    "id" UUID NOT NULL,
    "action_id" TEXT NOT NULL,
    "provider" TEXT NOT NULL DEFAULT '*',
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "avatar_action_settings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "avatar_action_logs_action_id_created_at_idx" ON "avatar_action_logs"("action_id", "created_at");

-- CreateIndex
CREATE INDEX "avatar_action_logs_session_id_idx" ON "avatar_action_logs"("session_id");

-- CreateIndex
CREATE INDEX "avatar_action_logs_status_created_at_idx" ON "avatar_action_logs"("status", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "avatar_action_settings_action_id_provider_key" ON "avatar_action_settings"("action_id", "provider");

-- AddForeignKey
ALTER TABLE "avatar_action_logs" ADD CONSTRAINT "avatar_action_logs_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "avatar_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
