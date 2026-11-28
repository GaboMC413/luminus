-- CreateEnum (idempotent)
DO $$
BEGIN
  CREATE TYPE "MarketingContactStatus" AS ENUM ('ACTIVE', 'UNSUBSCRIBED', 'BOUNCED', 'COMPLAINT');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE TYPE "MarketingCampaignStatus" AS ENUM ('DRAFT', 'SENDING', 'PAUSED', 'COMPLETED');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- CreateTable marketing_contacts
CREATE TABLE IF NOT EXISTS "marketing_contacts" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "email" VARCHAR NOT NULL,
  "first_name" VARCHAR NOT NULL DEFAULT '',
  "last_name" VARCHAR NOT NULL DEFAULT '',
  "country" VARCHAR,
  "city" VARCHAR,
  "profession" VARCHAR,
  "source" VARCHAR,
  "tags" VARCHAR[] DEFAULT ARRAY[]::VARCHAR[],
  "status" "MarketingContactStatus" NOT NULL DEFAULT 'ACTIVE',
  "bounce_reason" TEXT,
  "notes" TEXT,
  "user_id" UUID,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "marketing_contacts_pkey" PRIMARY KEY ("id")
);

-- CreateTable marketing_audiences
CREATE TABLE IF NOT EXISTS "marketing_audiences" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "legacy_id" VARCHAR,
  "name" VARCHAR NOT NULL,
  "description" TEXT,
  "filters" JSONB NOT NULL DEFAULT '{}',
  "is_system" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "marketing_audiences_pkey" PRIMARY KEY ("id")
);

-- CreateTable marketing_campaigns
CREATE TABLE IF NOT EXISTS "marketing_campaigns" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "legacy_id" VARCHAR,
  "name" VARCHAR,
  "subject" VARCHAR NOT NULL,
  "preview_text" TEXT,
  "from_name" VARCHAR NOT NULL DEFAULT 'LUMINUS LATAM',
  "from_email" VARCHAR NOT NULL DEFAULT 'info@luminuslatam.com',
  "html_content" TEXT NOT NULL,
  "audience_id" UUID,
  "target_tags" VARCHAR[] DEFAULT ARRAY[]::VARCHAR[],
  "status" "MarketingCampaignStatus" NOT NULL DEFAULT 'DRAFT',
  "total_recipients" INTEGER NOT NULL DEFAULT 0,
  "sent_count" INTEGER NOT NULL DEFAULT 0,
  "failed_count" INTEGER NOT NULL DEFAULT 0,
  "last_sent_at" TIMESTAMPTZ,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "marketing_campaigns_pkey" PRIMARY KEY ("id")
);

-- AlterTable sent_email_logs
ALTER TABLE "sent_email_logs"
  ADD COLUMN IF NOT EXISTS "campaign_id" UUID,
  ADD COLUMN IF NOT EXISTS "last_clicked_url" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "marketing_contacts_email_key" ON "marketing_contacts"("email");
CREATE INDEX IF NOT EXISTS "marketing_contacts_status_idx" ON "marketing_contacts"("status");
CREATE INDEX IF NOT EXISTS "marketing_contacts_country_idx" ON "marketing_contacts"("country");
CREATE INDEX IF NOT EXISTS "marketing_contacts_source_idx" ON "marketing_contacts"("source");
CREATE INDEX IF NOT EXISTS "marketing_contacts_created_at_idx" ON "marketing_contacts"("created_at");

CREATE UNIQUE INDEX IF NOT EXISTS "marketing_audiences_legacy_id_key" ON "marketing_audiences"("legacy_id");

CREATE UNIQUE INDEX IF NOT EXISTS "marketing_campaigns_legacy_id_key" ON "marketing_campaigns"("legacy_id");
CREATE INDEX IF NOT EXISTS "marketing_campaigns_status_idx" ON "marketing_campaigns"("status");
CREATE INDEX IF NOT EXISTS "marketing_campaigns_audience_id_idx" ON "marketing_campaigns"("audience_id");
CREATE INDEX IF NOT EXISTS "marketing_campaigns_created_at_idx" ON "marketing_campaigns"("created_at");

CREATE INDEX IF NOT EXISTS "sent_email_logs_campaign_id_idx" ON "sent_email_logs"("campaign_id");

-- AddForeignKey (idempotent)
DO $$
BEGIN
  ALTER TABLE "marketing_campaigns"
    ADD CONSTRAINT "marketing_campaigns_audience_id_fkey"
    FOREIGN KEY ("audience_id") REFERENCES "marketing_audiences"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER TABLE "sent_email_logs"
    ADD CONSTRAINT "sent_email_logs_campaign_id_fkey"
    FOREIGN KEY ("campaign_id") REFERENCES "marketing_campaigns"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
