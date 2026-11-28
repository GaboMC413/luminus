-- 1. Ensure canonical snake_case enums matching @@map(...) in schema.prisma exist
DO $$
BEGIN
  CREATE TYPE "marketing_contact_status" AS ENUM ('ACTIVE', 'UNSUBSCRIBED', 'BOUNCED', 'COMPLAINT');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE TYPE "marketing_campaign_status" AS ENUM ('DRAFT', 'SENDING', 'PAUSED', 'COMPLETED');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- 2. Ensure unsubscribed_emails table exists (safe no-op if already present)
CREATE TABLE IF NOT EXISTS "unsubscribed_emails" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "email" VARCHAR NOT NULL,
  "reason" VARCHAR,
  "source" VARCHAR DEFAULT 'newsletter',
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "unsubscribed_emails_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "unsubscribed_emails_email_key" ON "unsubscribed_emails"("email");
CREATE INDEX IF NOT EXISTS "unsubscribed_emails_email_idx" ON "unsubscribed_emails"("email");

-- 3. Convert marketing_contacts.status from "MarketingContactStatus" -> "marketing_contact_status" if needed
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'marketing_contacts'
      AND column_name = 'status'
      AND udt_name <> 'marketing_contact_status'
  ) THEN
    ALTER TABLE "marketing_contacts" ALTER COLUMN "status" DROP DEFAULT;
    ALTER TABLE "marketing_contacts"
      ALTER COLUMN "status" TYPE "marketing_contact_status"
      USING ("status"::text::"marketing_contact_status");
    ALTER TABLE "marketing_contacts"
      ALTER COLUMN "status" SET DEFAULT 'ACTIVE'::"marketing_contact_status";
  END IF;
END $$;

-- 4. Convert marketing_campaigns.status from "MarketingCampaignStatus" -> "marketing_campaign_status" if needed
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'marketing_campaigns'
      AND column_name = 'status'
      AND udt_name <> 'marketing_campaign_status'
  ) THEN
    ALTER TABLE "marketing_campaigns" ALTER COLUMN "status" DROP DEFAULT;
    ALTER TABLE "marketing_campaigns"
      ALTER COLUMN "status" TYPE "marketing_campaign_status"
      USING ("status"::text::"marketing_campaign_status");
    ALTER TABLE "marketing_campaigns"
      ALTER COLUMN "status" SET DEFAULT 'DRAFT'::"marketing_campaign_status";
  END IF;
END $$;

-- 5. Align sent_email_logs.last_clicked_url to VARCHAR (matching @db.VarChar in schema.prisma)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'sent_email_logs'
      AND column_name = 'last_clicked_url'
      AND data_type = 'text'
  ) THEN
    ALTER TABLE "sent_email_logs"
      ALTER COLUMN "last_clicked_url" TYPE VARCHAR;
  END IF;
END $$;

-- 6. Drop orphaned PascalCase enum types if no columns depend on them
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND udt_name = 'MarketingContactStatus'
  ) THEN
    DROP TYPE IF EXISTS "MarketingContactStatus";
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND udt_name = 'MarketingCampaignStatus'
  ) THEN
    DROP TYPE IF EXISTS "MarketingCampaignStatus";
  END IF;
END $$;
