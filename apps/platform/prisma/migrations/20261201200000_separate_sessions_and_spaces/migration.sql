-- Separate Introductory Sessions (specialist_availability -> specialist_profiles) from Spaces (specialist_spaces)
-- and allow standalone Admin-created Spaces (nullable user_id on specialist_spaces).

-- 1. Add session_timezone to specialist_profiles
ALTER TABLE "specialist_profiles"
ADD COLUMN IF NOT EXISTS "session_timezone" VARCHAR;

-- 2. Add user_id to specialist_availability and backfill from specialist_spaces before dropping space_id
ALTER TABLE "specialist_availability"
ADD COLUMN IF NOT EXISTS "user_id" UUID;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'specialist_availability'
      AND column_name = 'space_id'
  ) THEN
    EXECUTE '
      UPDATE "specialist_availability" sa
      SET "user_id" = ss."user_id"
      FROM "specialist_spaces" ss
      WHERE sa."space_id" = ss."id"
        AND sa."user_id" IS NULL
    ';

    DELETE FROM "specialist_availability" WHERE "user_id" IS NULL;

    ALTER TABLE "specialist_availability"
      DROP CONSTRAINT IF EXISTS "specialist_availability_space_id_fkey";

    DROP INDEX IF EXISTS "specialist_availability_space_id_idx";

    ALTER TABLE "specialist_availability"
      DROP COLUMN "space_id";
  END IF;
END $$;

ALTER TABLE "specialist_availability"
ALTER COLUMN "user_id" SET NOT NULL;

CREATE INDEX IF NOT EXISTS "specialist_availability_user_id_idx"
ON "specialist_availability"("user_id");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'specialist_availability_user_id_fkey'
  ) THEN
    ALTER TABLE "specialist_availability"
      ADD CONSTRAINT "specialist_availability_user_id_fkey"
      FOREIGN KEY ("user_id")
      REFERENCES "specialist_profiles"("user_id")
      ON DELETE CASCADE
      ON UPDATE CASCADE;
  END IF;
END $$;

-- 3. Remove synthetic dummy spaces created as an availability workaround
DELETE FROM "specialist_spaces"
WHERE "name" = 'Atención Online / Consultorio'
  AND "address" IS NULL
  AND "description" IS NULL;

-- 4. Allow standalone Admin-created spaces (nullable user_id with ON DELETE SET NULL)
ALTER TABLE "specialist_spaces"
DROP CONSTRAINT IF EXISTS "specialist_spaces_user_id_fkey";

ALTER TABLE "specialist_spaces"
ALTER COLUMN "user_id" DROP NOT NULL;

ALTER TABLE "specialist_spaces"
ADD CONSTRAINT "specialist_spaces_user_id_fkey"
FOREIGN KEY ("user_id")
REFERENCES "specialist_profiles"("user_id")
ON DELETE SET NULL
ON UPDATE CASCADE;

-- 5. Backfill session_timezone and missing specialist_availability from accepted postulations
WITH latest_accepted AS (
  SELECT DISTINCT ON ("user_id")
    "user_id",
    "sessions_data"
  FROM "specialist_postulations"
  WHERE "status" = 'accepted'
    AND "sessions_data" IS NOT NULL
  ORDER BY "user_id", "created_at" DESC
)
UPDATE "specialist_profiles" sp
SET "session_timezone" = NULLIF(TRIM(SPLIT_PART(la."sessions_data"->>'timeZone', ' (', 1)), '')
FROM latest_accepted la
WHERE sp."user_id" = la."user_id"
  AND sp."session_timezone" IS NULL
  AND la."sessions_data"->>'timeZone' IS NOT NULL;

WITH latest_accepted AS (
  SELECT DISTINCT ON ("user_id")
    "user_id",
    "sessions_data"
  FROM "specialist_postulations"
  WHERE "status" = 'accepted'
    AND "sessions_data" IS NOT NULL
    AND ("sessions_data"->>'enabled')::boolean = true
    AND jsonb_typeof("sessions_data"->'selectedDays') = 'array'
  ORDER BY "user_id", "created_at" DESC
)
INSERT INTO "specialist_availability" ("user_id", "day_of_week", "start_time", "end_time", "is_active")
SELECT
  sp."user_id",
  CASE LOWER(TRIM(day_name))
    WHEN 'lunes' THEN 0
    WHEN 'lun' THEN 0
    WHEN 'martes' THEN 1
    WHEN 'mar' THEN 1
    WHEN 'miércoles' THEN 2
    WHEN 'miercoles' THEN 2
    WHEN 'mie' THEN 2
    WHEN 'jueves' THEN 3
    WHEN 'jue' THEN 3
    WHEN 'viernes' THEN 4
    WHEN 'vie' THEN 4
    WHEN 'sábado' THEN 5
    WHEN 'sabado' THEN 5
    WHEN 'sab' THEN 5
    WHEN 'domingo' THEN 6
    WHEN 'dom' THEN 6
    ELSE NULL
  END AS day_of_week,
  COALESCE(NULLIF(TRIM(la."sessions_data"->>'startTime'), ''), '09:00'),
  COALESCE(NULLIF(TRIM(la."sessions_data"->>'endTime'), ''), '18:00'),
  true
FROM "specialist_profiles" sp
JOIN latest_accepted la ON la."user_id" = sp."user_id"
CROSS JOIN LATERAL jsonb_array_elements_text(la."sessions_data"->'selectedDays') AS day_name
WHERE NOT EXISTS (
  SELECT 1
  FROM "specialist_availability" sa
  WHERE sa."user_id" = sp."user_id"
)
AND LOWER(TRIM(day_name)) IN (
  'lunes', 'lun', 'martes', 'mar', 'miércoles', 'miercoles', 'mie',
  'jueves', 'jue', 'viernes', 'vie', 'sábado', 'sabado', 'sab', 'domingo', 'dom'
);
