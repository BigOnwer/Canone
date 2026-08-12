import { NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { requireAuth, isAuthError } from "@/app/lib/auth-helpers";
import { checkPlanFeature, getProjectAccessPolicy } from "@/app/lib/billing";

export async function GET() {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;

  const [timeAccess, projectAccess] = await Promise.all([
    checkPlanFeature(ctx.studioId, "timeTracking"),
    getProjectAccessPolicy(ctx.studioId),
  ]);

  const accessibleProjectFilter = projectAccess.paymentPaused
    ? {
        OR: [
          { status: { in: ["ENTREGUE" as const, "CANCELADO" as const] } },
          { isPriority: true },
        ],
      }
    : {};

  const [projects, timeEntries, pendingApprovals] = await Promise.all([
    prisma.project.findMany({
      where: { studioId: ctx.studioId, ...accessibleProjectFilter },
      select: {
        id: true, name: true, clientName: true, status: true,
        progress: true, budget: true, spent: true,
      },
      orderBy: { updatedAt: "desc" },
    }),
    timeAccess.allowed
      ? prisma.timeEntry.findMany({
          where: {
            project: { studioId: ctx.studioId, ...accessibleProjectFilter },
            date: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
          },
          select: { hours: true, billable: true },
        })
      : Promise.resolve([]),
    prisma.stage.count({
      where: {
        status: "APROVACAO",
        project: { studioId: ctx.studioId, ...accessibleProjectFilter },
      },
    }),
  ]);

  const totalBudget = projects.reduce((sum, project) => sum + project.budget, 0);
  const totalSpent = projects.reduce((sum, project) => sum + project.spent, 0);
  const totalHours = timeEntries.reduce((sum, entry) => sum + entry.hours, 0);
  const billableHours = timeEntries.filter((entry) => entry.billable).reduce((sum, entry) => sum + entry.hours, 0);
  const activeProjects = projects.filter((project) => !["ENTREGUE", "CANCELADO"].includes(project.status)).length;

  return NextResponse.json({
    stats: { totalBudget, totalSpent, totalHours, billableHours, activeProjects, pendingApprovals },
    projects: projects.slice(0, 5),
  });
}
