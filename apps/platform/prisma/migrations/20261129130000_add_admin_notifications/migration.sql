CREATE TABLE IF NOT EXISTS "admin_notifications" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "type" VARCHAR(64) NOT NULL,
  "title" VARCHAR(255) NOT NULL,
  "body" TEXT NOT NULL,
  "target_tab" VARCHAR(64) NOT NULL,
  "action_url" VARCHAR(255),
  "metadata" JSONB,
  "read_at" TIMESTAMPTZ,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT "admin_notifications_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "admin_notifications_read_at_created_at_idx"
  ON "admin_notifications"("read_at", "created_at");

CREATE INDEX IF NOT EXISTS "admin_notifications_created_at_idx"
  ON "admin_notifications"("created_at");

CREATE TABLE IF NOT EXISTS "admin_notification_recipients" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "email" VARCHAR(255) NOT NULL,
  "enabled" BOOLEAN NOT NULL DEFAULT TRUE,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT "admin_notification_recipients_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "admin_notification_recipients_email_key"
  ON "admin_notification_recipients"("email");

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_name = 'contact_notification_recipients'
  ) THEN
    INSERT INTO "admin_notification_recipients" ("email", "enabled", "created_at")
    SELECT LOWER(TRIM("email")), TRUE, "created_at"
    FROM "contact_notification_recipients"
    ON CONFLICT ("email") DO NOTHING;
  END IF;
END $$;

INSERT INTO "admin_notification_recipients" ("email", "enabled")
SELECT v.email, TRUE
FROM (VALUES ('info@luminuslatam.com'), ('gabrielmedcap@hotmail.com')) AS v(email)
WHERE NOT EXISTS (SELECT 1 FROM "admin_notification_recipients");
