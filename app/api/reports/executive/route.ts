import { NextResponse } from "next/server";
import { isAuthError, requireAuth } from "@/app/lib/auth-helpers";
import { requirePlanFeature } from "@/app/lib/billing";
import { prisma } from "@/app/lib/prisma";

export async function GET() {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;

  const planAccess = await requirePlanFeature(ctx.studioId, "reports");
  if (planAccess) return planAccess;

  const [projects, invoices, tasks, entries] = await Promise.all([
    prisma.project.findMany({
      where: { studioId: ctx.studioId },
      select: {
        id: true,
        name: true,
        budget: true,
        spent: true,
        progress: true,
        endDate: true,
        stages: { select: { status: true, endDate: true } },
      },
    }),
    prisma.projectInvoice.findMany({
      where: { project: { studioId: ctx.studioId } },
      select: { amountCents: true, status: true, dueDate: true },
    }),
    prisma.stageTask.findMany({
      where: { project: { studioId: ctx.studioId } },
      select: { status: true, dueDate: true },
    }),
    prisma.timeEntry.aggregate({
      where: { project: { studioId: ctx.studioId } },
      _sum: { hours: true },
    }),
  ]);

  const now = new Date();
  const active = projects.filter((project) => project.progress < 100).length;
  const delayed = projects.filter((project) =>
    project.stages.some(
      (stage) => stage.endDate && stage.endDate < now && stage.status !== "APROVADO",
    ),
  ).length;
  const openReceivables = invoices
    .filter((item) => item.status === "PENDING")
    .reduce((sum, item) => sum + item.amountCents, 0);
  const overdueReceivables = invoices
    .filter((item) => item.status === "PENDING" && item.dueDate < now)
    .reduce((sum, item) => sum + item.amountCents, 0);

  return NextResponse.json({
    totals: {
      projects: projects.length,
      active,
      budget: projects.reduce((sum, project) => sum + project.budget, 0),
      spent: projects.reduce((sum, project) => sum + project.spent, 0),
      hours: entries._sum.hours ?? 0,
      openReceivables,
      overdueReceivables,
      delayedProjects: delayed,
      openTasks: tasks.filter((task) => task.status !== "DONE").length,
    },
    projects: projects.map((project) => ({
      id: project.id,
      name: project.name,
      progress: project.progress,
      budget: project.budget,
      spent: project.spent,
      delayed: project.stages.some(
        (stage) => stage.endDate && stage.endDate < now && stage.status !== "APROVADO",
      ),
    })),
  });
}
