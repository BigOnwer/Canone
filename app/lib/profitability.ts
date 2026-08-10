import { prisma } from "./prisma";

/**
 * Funções centrais de rentabilidade — usadas por Horas, Orçamentos, Fornecedores
 * e Cotações. Mantidas num único lugar para que os módulos fiquem realmente
 * conectados: uma mudança na fórmula de margem afeta dashboard, projeto e
 * proposta ao mesmo tempo, sem duplicar lógica.
 */

// ── Custo real de um projeto (horas + fornecedores aprovados) ──────────────

export async function calculateProjectActualCost(projectId: string) {
  const [timeEntries, approvedQuotes] = await Promise.all([
    prisma.timeEntry.findMany({
      where: { projectId },
      select: { hours: true, hourlyCost: true, billableRate: true },
    }),
    prisma.quote.findMany({
      where: { projectId, status: "APROVADA" },
      select: { total: true },
    }),
  ]);

  const laborCost = (timeEntries as any[]).reduce(
    (s: number, t: any) => s + t.hours * t.hourlyCost,
    0
  );
  const laborBilled = (timeEntries as any[]).reduce(
    (s: number, t: any) => s + t.hours * t.billableRate,
    0
  );
  const supplierCost = (approvedQuotes as any[]).reduce(
    (s: number, q: any) => s + q.total,
    0
  );

  return {
    laborCost,
    laborBilled,
    supplierCost,
    totalCost: laborCost + supplierCost,
  };
}

/**
 * Recalcula Project.spent com base no custo real (mão de obra + fornecedores
 * aprovados). Chamar sempre que: um TimeEntry é criado/editado/removido, ou
 * uma Quote muda de status para/de APROVADA.
 */
export async function recalculateProjectSpent(projectId: string) {
  const { totalCost } = await calculateProjectActualCost(projectId);
  await prisma.project.update({
    where: { id: projectId },
    data: { spent: totalCost },
  });
  return totalCost;
}

// ── Comparação previsto vs. realizado por etapa ─────────────────────────────

export async function getStageHoursProgress(stageId: string) {
  const stage = await prisma.stage.findUnique({
    where: { id: stageId },
    select: { estimatedHours: true },
  });
  const entries = await prisma.timeEntry.findMany({
    where: { stageId },
    select: { hours: true },
  });
  const actualHours = (entries as any[]).reduce((s: number, e: any) => s + e.hours, 0);
  const estimatedHours = (stage as any)?.estimatedHours ?? null;

  return {
    estimatedHours,
    actualHours,
    pct: estimatedHours ? Math.round((actualHours / estimatedHours) * 100) : null,
    overBudget: estimatedHours ? actualHours > estimatedHours : false,
  };
}

// ── Rating de fornecedor (calculado, nunca editado manualmente) ───────────

/**
 * rating = (taxa_aprovação × 0.4) + (pontualidade × 0.3) + (competitividade × 0.3)
 * Normalizado para escala 0-5. Recalcular sempre que uma Quote daquele
 * fornecedor mudar de status ou ganhar actualDeliveryDate.
 */
export async function recalculateSupplierRating(supplierId: string) {
  const quotes = await prisma.quote.findMany({
    where: { supplierId },
    select: {
      status: true,
      total: true,
      promisedDeliveryDate: true,
      actualDeliveryDate: true,
    },
  });

  const total = quotes.length;
  if (total === 0) return 0;

  const decided = (quotes as any[]).filter(
    (q: any) => q.status === "APROVADA" || q.status === "REJEITADA"
  );
  const approvalRate = decided.length
    ? (decided as any[]).filter((q: any) => q.status === "APROVADA").length / decided.length
    : 0;

  const withDelivery = (quotes as any[]).filter(
    (q: any) => q.promisedDeliveryDate && q.actualDeliveryDate
  );
  const onTimeRate = withDelivery.length
    ? withDelivery.filter(
        (q: any) => new Date(q.actualDeliveryDate) <= new Date(q.promisedDeliveryDate)
      ).length / withDelivery.length
    : 0.5; // neutro quando não há dado suficiente ainda

  // Competitividade: sem um "preço de mercado" externo, usamos taxa de
  // aprovação como proxy parcial — refinar quando QuoteRequest (comparação
  // multi-fornecedor) existir e pudermos comparar preço relativo real.
  const competitiveness = approvalRate;

  const rating =
    (approvalRate * 0.4 + onTimeRate * 0.3 + competitiveness * 0.3) * 5;

  await prisma.supplier.update({
    where: { id: supplierId },
    data: { rating: Math.round(rating * 10) / 10 },
  });

  return rating;
}

// ── Métricas de fornecedor para a tela de ranking ───────────────────────────

export async function getSupplierMetrics(supplierId: string) {
  const quotes = await prisma.quote.findMany({
    where: { supplierId },
    select: {
      status: true,
      total: true,
      promisedDeliveryDate: true,
      actualDeliveryDate: true,
      createdAt: true,
    },
  });

  const decided = (quotes as any[]).filter(
    (q: any) => q.status === "APROVADA" || q.status === "REJEITADA"
  );
  const approvalRate = decided.length
    ? (decided as any[]).filter((q: any) => q.status === "APROVADA").length / decided.length
    : null;

  const delivered = (quotes as any[]).filter(
    (q: any) => q.promisedDeliveryDate && q.actualDeliveryDate
  );
  const avgDeliveryDays = delivered.length
    ? delivered.reduce((s: number, q: any) => {
        const days =
          (new Date(q.actualDeliveryDate).getTime() - new Date(q.createdAt).getTime()) /
          86_400_000;
        return s + days;
      }, 0) / delivered.length
    : null;

  const onTimeRate = delivered.length
    ? delivered.filter(
        (q: any) => new Date(q.actualDeliveryDate) <= new Date(q.promisedDeliveryDate)
      ).length / delivered.length
    : null;

  return {
    totalQuotes: quotes.length,
    approvalRate,
    avgDeliveryDays,
    onTimeRate,
  };
}

// ── Margem prevista de uma proposta de orçamento ────────────────────────────

export function calculateBudgetMargin(params: {
  subtotal: number;
  discountPct: number;
  indirectCostPct: number;
  taxPct: number;
  riskReservePct: number;
  estimatedCost: number;
}) {
  const { subtotal, discountPct, indirectCostPct, taxPct, riskReservePct, estimatedCost } = params;

  const afterDiscount = subtotal * (1 - discountPct / 100);
  const total = afterDiscount * (1 + (indirectCostPct + taxPct + riskReservePct) / 100);
  const profit = total - estimatedCost;
  const marginPct = total > 0 ? (profit / total) * 100 : 0;

  return { total, profit, marginPct };
}
