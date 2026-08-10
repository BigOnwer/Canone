import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { requireAuth, isAuthError, requireProjectAccess } from "@/app/lib/auth-helpers";
import { requirePlanFeature } from "@/app/lib/billing";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, { params }: Params) {
  const ctx = await requireAuth(); if (isAuthError(ctx)) return ctx;
  const planAccess = await requirePlanFeature(ctx.studioId, "reports"); if (planAccess) return planAccess;
  const { id } = await params;
  const access = await requireProjectAccess(id, ctx.studioId); if (access instanceof NextResponse) return access;
  const project = await prisma.project.findFirst({ where: { id, studioId: ctx.studioId }, select: { budget: true, spent: true, endDate: true, stages: { select: { id: true, name: true, status: true, endDate: true, dependsOnIds: true, estimatedHours: true, timeEntries: { select: { hours: true } } } }, changeRequests: { where: { status: "PENDING" }, select: { id: true } }, invoices: { where: { status: "PENDING" }, select: { amountCents: true, dueDate: true } } } });
  if (!project) return NextResponse.json({ error: "Projeto não encontrado" }, { status: 404 });
  const today = new Date();
  const delayedStages = project.stages.filter((stage) => stage.endDate && stage.endDate < today && stage.status !== "APROVADO");
  const missingDates = project.stages.filter((stage) => !stage.endDate || !stage.estimatedHours).length;
  const hoursEstimated = project.stages.reduce((sum, stage) => sum + (stage.estimatedHours ?? 0), 0);
  const hoursActual = project.stages.reduce((sum, stage) => sum + stage.timeEntries.reduce((total, entry) => total + entry.hours, 0), 0);
  const overdueInvoices = project.invoices.filter((invoice) => invoice.dueDate < today);
  const budgetPct = project.budget > 0 ? Math.round(project.spent / project.budget * 100) : null;
  const risks = [
    ...delayedStages.map((stage) => ({ level: "high", message: `Etapa atrasada: ${stage.name}` })),
    ...(budgetPct !== null && budgetPct >= 90 ? [{ level: budgetPct > 100 ? "high" : "medium", message: `Orçamento consumido: ${budgetPct}%` }] : []),
    ...(project.changeRequests.length ? [{ level: "medium", message: `${project.changeRequests.length} alteração(ões) aguardando decisão` }] : []),
    ...(overdueInvoices.length ? [{ level: "high", message: `${overdueInvoices.length} cobrança(s) em atraso` }] : []),
    ...(missingDates ? [{ level: "low", message: `${missingDates} etapa(s) sem estimativa completa` }] : []),
  ];
  const score = Math.max(0, 100 - delayedStages.length * 18 - (budgetPct && budgetPct > 100 ? 25 : budgetPct && budgetPct >= 90 ? 10 : 0) - project.changeRequests.length * 5 - overdueInvoices.length * 10 - missingDates * 3);
  return NextResponse.json({ score, status: score >= 80 ? "healthy" : score >= 55 ? "attention" : "critical", budgetPct, hoursEstimated, hoursActual, delayedStages: delayedStages.length, pendingChanges: project.changeRequests.length, overdueInvoices: overdueInvoices.length, risks });
}
