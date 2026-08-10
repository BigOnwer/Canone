import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { requireAuth, isAuthError } from "@/app/lib/auth-helpers";
import { getSupplierMetrics } from "@/app/lib/profitability";
import { requirePlanFeature } from "@/app/lib/billing";

/**
 * Ranking de fornecedores baseado em dado real, não em "feeling". Ordena por
 * rating calculado (ver recalculateSupplierRating em profitability.ts) e
 * anexa as métricas que justificam o número: taxa de aprovação, prazo médio
 * de entrega, taxa de pontualidade.
 */
export async function GET(req: NextRequest) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;
  const planAccess = await requirePlanFeature(ctx.studioId, "suppliers");
  if (planAccess) return planAccess;

  const { searchParams } = new URL(req.url);
  const category = searchParams.get("category");

  const suppliers = await prisma.supplier.findMany({
    where: {
      studioId: ctx.studioId,
      active: true,
      ...(category ? { category } : {}),
    },
    orderBy: { rating: "desc" },
  });

  const withMetrics = await Promise.all(
    (suppliers as any[]).map(async (s: any) => ({
      ...s,
      metrics: await getSupplierMetrics(s.id),
    }))
  );

  // Agrupado por categoria para a tela de ranking mostrar "melhor da
  // categoria X" sem o front precisar fazer essa lógica.
  const byCategory = withMetrics.reduce((acc: Record<string, any[]>, s: any) => {
    (acc[s.category] ??= []).push(s);
    return acc;
  }, {});

  return NextResponse.json({ suppliers: withMetrics, byCategory });
}
