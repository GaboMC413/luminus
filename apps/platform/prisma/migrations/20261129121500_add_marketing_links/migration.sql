-- CreateTable
CREATE TABLE "marketing_links" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "title" VARCHAR NOT NULL,
    "url" VARCHAR NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "marketing_links_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "marketing_links_is_active_sort_order_idx" ON "marketing_links"("is_active", "sort_order");
