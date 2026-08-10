-- Migration: 002_rentabilidade_e_cotacoes
-- Sprint 1 da análise de produto: fundação de rentabilidade (custo por hora,
-- horas previstas por etapa) + melhorias em fornecedores/cotações (prazo de
-- entrega, aprovação interna) + campos de orçamento avançado (custos
-- indiretos, impostos, reserva de risco, múltiplas versões).

-- ── StudioMember: custo/hora e capacidade ──────────────────────────────────
ALTER TABLE "StudioMember"
  ADD COLUMN "hourlyCost" DOUBLE PRECISION NOT NULL DEFAULT 0,
  ADD COLUMN "billableRate" DOUBLE PRECISION NOT NULL DEFAULT 0,
  ADD COLUMN "weeklyCapacityHours" DOUBLE PRECISION NOT NULL DEFAULT 40;

-- ── Studio: limite de aprovação de cotações ────────────────────────────────
ALTER TABLE "Studio"
  ADD COLUMN "approvalThreshold" DOUBLE PRECISION;

-- ── Stage: horas previstas ──────────────────────────────────────────────────
ALTER TABLE "Stage"
  ADD COLUMN "estimatedHours" DOUBLE PRECISION;

-- ── TimeEntry: vínculo com etapa + snapshot de custo/valor ────────────────
ALTER TABLE "TimeEntry"
  ADD COLUMN "stageId" TEXT,
  ADD COLUMN "hourlyCost" DOUBLE PRECISION NOT NULL DEFAULT 0,
  ADD COLUMN "billableRate" DOUBLE PRECISION NOT NULL DEFAULT 0;

ALTER TABLE "TimeEntry" ADD CONSTRAINT "TimeEntry_stageId_fkey"
  FOREIGN KEY ("stageId") REFERENCES "Stage"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "TimeEntry_stageId_idx" ON "TimeEntry"("stageId");

-- ── Quote: prazo de entrega e aprovação ─────────────────────────────────────
ALTER TABLE "Quote"
  ADD COLUMN "promisedDeliveryDate" TIMESTAMP(3),
  ADD COLUMN "actualDeliveryDate" TIMESTAMP(3),
  ADD COLUMN "approvedById" TEXT;

-- ── BudgetProposal: custos indiretos, impostos, risco, versões ────────────
ALTER TABLE "BudgetProposal"
  ADD COLUMN "indirectCostPct" DOUBLE PRECISION NOT NULL DEFAULT 0,
  ADD COLUMN "taxPct" DOUBLE PRECISION NOT NULL DEFAULT 0,
  ADD COLUMN "riskReservePct" DOUBLE PRECISION NOT NULL DEFAULT 0,
  ADD COLUMN "estimatedCost" DOUBLE PRECISION NOT NULL DEFAULT 0,
  ADD COLUMN "tier" TEXT,
  ADD COLUMN "proposalGroupId" TEXT;

CREATE INDEX "BudgetProposal_proposalGroupId_idx" ON "BudgetProposal"("proposalGroupId");

-- ── Supplier.rating comment: agora é calculado, não editado manualmente ───
-- (nenhuma alteração de coluna necessária — apenas muda a forma como a
-- aplicação escreve nesse campo, via recalculateSupplierRating())
