-- CreateEnum
CREATE TYPE "crm_pipeline_type" AS ENUM ('SPECIALIST', 'BUSINESS', 'GENERAL');

-- CreateEnum
CREATE TYPE "crm_pipeline_stage" AS ENUM ('NONE', 'NEW', 'CONTACTED', 'INVITED', 'JOINED', 'DISCARDED');

-- AlterTable
ALTER TABLE "marketing_contacts"
ADD COLUMN "phone" VARCHAR,
ADD COLUMN "social_url" VARCHAR,
ADD COLUMN "pipeline_type" "crm_pipeline_type" NOT NULL DEFAULT 'SPECIALIST',
ADD COLUMN "pipeline_stage" "crm_pipeline_stage" NOT NULL DEFAULT 'NONE',
ADD COLUMN "external_lead_id" VARCHAR;

-- CreateTable
CREATE TABLE "specialist_invites" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "email" VARCHAR,
    "token_hash" VARCHAR NOT NULL,
    "label" VARCHAR,
    "max_uses" INTEGER NOT NULL DEFAULT 1,
    "used_count" INTEGER NOT NULL DEFAULT 0,
    "contact_id" UUID,
    "invited_by_user_id" UUID,
    "expires_at" TIMESTAMPTZ NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "specialist_invites_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "marketing_contacts_external_lead_id_key" ON "marketing_contacts"("external_lead_id");

-- CreateIndex
CREATE INDEX "marketing_contacts_pipeline_type_pipeline_stage_idx" ON "marketing_contacts"("pipeline_type", "pipeline_stage");

-- CreateIndex
CREATE UNIQUE INDEX "specialist_invites_token_hash_key" ON "specialist_invites"("token_hash");

-- CreateIndex
CREATE INDEX "specialist_invites_email_idx" ON "specialist_invites"("email");
