-- Migration 004: supplier token para link público de cotação
ALTER TABLE "Quote"
  ADD COLUMN IF NOT EXISTS "supplierToken"    TEXT UNIQUE DEFAULT gen_random_uuid()::text,
  ADD COLUMN IF NOT EXISTS "supplierViewedAt" TIMESTAMP(3);

-- Garante que cotações existentes ganhem tokens únicos
UPDATE "Quote" SET "supplierToken" = gen_random_uuid()::text WHERE "supplierToken" IS NULL;
ALTER TABLE "Quote" ALTER COLUMN "supplierToken" SET NOT NULL;
