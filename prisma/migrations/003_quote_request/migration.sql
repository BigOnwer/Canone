-- Migration 003: QuoteRequest (rodada de cotação)
ALTER TABLE "Quote" ADD COLUMN IF NOT EXISTS "quoteRequestId" TEXT;

CREATE TABLE IF NOT EXISTS "QuoteRequest" (
  "id" TEXT NOT NULL,"projectId" TEXT NOT NULL,"studioId" TEXT NOT NULL,
  "title" TEXT NOT NULL,"deadline" TIMESTAMP(3),"status" TEXT NOT NULL DEFAULT 'OPEN',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "QuoteRequest_pkey" PRIMARY KEY ("id")
);
CREATE TABLE IF NOT EXISTS "QuoteRequestItem" (
  "id" TEXT NOT NULL,"quoteRequestId" TEXT NOT NULL,
  "name" TEXT NOT NULL,"qty" DOUBLE PRECISION NOT NULL,"unit" TEXT NOT NULL DEFAULT 'un',
  CONSTRAINT "QuoteRequestItem_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "Quote_quoteRequestId_idx" ON "Quote"("quoteRequestId");
CREATE INDEX IF NOT EXISTS "QuoteRequest_projectId_idx" ON "QuoteRequest"("projectId");
ALTER TABLE "Quote" ADD CONSTRAINT IF NOT EXISTS "Quote_quoteRequestId_fkey" FOREIGN KEY ("quoteRequestId") REFERENCES "QuoteRequest"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "QuoteRequest" ADD CONSTRAINT IF NOT EXISTS "QuoteRequest_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "QuoteRequestItem" ADD CONSTRAINT IF NOT EXISTS "QuoteRequestItem_quoteRequestId_fkey" FOREIGN KEY ("quoteRequestId") REFERENCES "QuoteRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;
