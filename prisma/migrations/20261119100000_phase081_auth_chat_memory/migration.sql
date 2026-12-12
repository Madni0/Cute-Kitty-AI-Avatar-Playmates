-- AlterTable
ALTER TABLE "account_settings" ADD COLUMN     "memory_enabled" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "character_personalities" ADD COLUMN     "overrides" JSONB,
ADD COLUMN     "updated_by" TEXT;

-- AlterTable
ALTER TABLE "conversations" ADD COLUMN     "mode" TEXT NOT NULL DEFAULT 'normal';

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "age_verification_method" TEXT,
ADD COLUMN     "age_verified_at" TIMESTAMP(3),
ADD COLUMN     "birth_date" DATE;

-- CreateTable
CREATE TABLE "moderation_events" (
    "id" UUID NOT NULL,
    "user_id" UUID,
    "surface" TEXT NOT NULL,
    "direction" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "moderation_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "moderation_events_user_id_created_at_idx" ON "moderation_events"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "moderation_events_category_created_at_idx" ON "moderation_events"("category", "created_at");
