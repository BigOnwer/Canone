import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { requireAuth, isAuthError, requireProjectAccess } from "@/app/lib/auth-helpers";
import { requirePlanFeature } from "@/app/lib/billing";
import { calculateProjectActualCost, getStageHoursProgress } from "@/app/lib/profitability";

type Params = { params: Promise<{ id: string }> };

/**
 * Relatório de rentabilidade do projeto — a métrica que faltava no produto:
 * orçado vs. custo real (mão de obra + fornecedores) vs. margem realizada,
 * mais a comparação previsto/realizado por etapa.
 */
export async function GET(_req: NextRequest, { params }: Params) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;

  const planAccess = await requirePlanFeature(ctx.studioId, "reports");
  if (planAccess) return planAccess;

  const { id } = await params;

  const access = await requireProjectAccess(id, ctx.studioId);
  if (access instanceof NextResponse) return access;

  const project = await prisma.project.findUnique({
    where: { id },
    select: { budget: true, stages: { select: { id: true, name: true, estimatedHours: true } } },
  });
  if (!project) return NextResponse.json({ error: "Projeto não encontrado" }, { status: 404 });

  const { laborCost, laborBilled, supplierCost, totalCost } = await calculateProjectActualCost(id);

  const profit = project.budget - totalCost;
  const marginPct = project.budget > 0 ? (profit / project.budget) * 100 : 0;

  const stageProgress = await Promise.all(
    project.stages.map(async (stage) => ({
      stageId: stage.id,
      name: stage.name,
      ...(await getStageHoursProgress(stage.id)),
    }))
  );

  return NextResponse.json({
    budget: project.budget,
    laborCost,
    laborBilled,
    supplierCost,
    totalCost,
    profit,
    marginPct,
    stages: stageProgress,
  });
}
