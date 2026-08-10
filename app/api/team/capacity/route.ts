import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { requireAuth, isAuthError } from "@/app/lib/auth-helpers";
import { requirePlanFeature } from "@/app/lib/billing";

function startOfWeek(value: Date) {
  const date = new Date(value);
  const daysSinceMonday = (date.getDay() + 6) % 7;
  date.setDate(date.getDate() - daysSinceMonday);
  date.setHours(0, 0, 0, 0);
  return date;
}

function weekKey(value: Date) {
  return startOfWeek(value).toISOString().slice(0, 10);
}

function capacityStatus(utilizationPct: number) {
  if (utilizationPct > 100) return "overbooked" as const;
  if (utilizationPct > 85) return "high" as const;
  if (utilizationPct < 40) return "low" as const;
  return "normal" as const;
}

/**
 * Compara horas realizadas e planejamento futuro. Para a semana atual e as
 * futuras, a maior carga entre planejada e realizada é usada na previsão,
 * evitando contar duas vezes uma alocação que já começou a ser executada.
 */
export async function GET(req: NextRequest) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;
  const planAccess = await requirePlanFeature(ctx.studioId, "capacity");
  if (planAccess) return planAccess;

  const { searchParams } = new URL(req.url);
  const parsedWeeks = Number.parseInt(searchParams.get("weeks") ?? "1", 10);
  const weeks = Number.isFinite(parsedWeeks) ? Math.max(1, Math.min(12, parsedWeeks)) : 1;
  const currentWeekStart = startOfWeek(new Date());
  const periodEnd = new Date(currentWeekStart);
  periodEnd.setDate(periodEnd.getDate() + weeks * 7);
  const weekStarts = Array.from({ length: weeks }, (_, index) => {
    const date = new Date(currentWeekStart);
    date.setDate(date.getDate() + index * 7);
    return date;
  });

  const [members, entries, allocations, projects] = await Promise.all([
    prisma.studioMember.findMany({
      where: { studioId: ctx.studioId },
      select: {
        userId: true,
        role: true,
        weeklyCapacityHours: true,
        user: { select: { name: true, image: true } },
      },
    }),
    prisma.timeEntry.findMany({
      where: { project: { studioId: ctx.studioId }, date: { gte: currentWeekStart, lt: periodEnd } },
      select: { userId: true, date: true, hours: true, billable: true },
    }),
    prisma.plannedAllocation.findMany({
      where: { stage: { project: { studioId: ctx.studioId } }, weekStart: { gte: currentWeekStart, lt: periodEnd } },
      select: {
        id: true,
        userId: true,
        weekStart: true,
        plannedHours: true,
        stage: { select: { id: true, name: true, project: { select: { id: true, name: true } } } },
      },
      orderBy: [{ weekStart: "asc" }, { createdAt: "asc" }],
    }),
    prisma.project.findMany({
      where: { studioId: ctx.studioId, status: { notIn: ["ENTREGUE", "CANCELADO"] } },
      select: { id: true, name: true, stages: { select: { id: true, name: true, status: true }, orderBy: { order: "asc" } } },
      orderBy: { updatedAt: "desc" },
    }),
  ]);

  const actualByMemberWeek = new Map<string, number>();
  const billableByMember = new Map<string, number>();
  for (const entry of entries) {
    const key = `${entry.userId}:${weekKey(entry.date)}`;
    actualByMemberWeek.set(key, (actualByMemberWeek.get(key) ?? 0) + entry.hours);
    if (entry.billable) billableByMember.set(entry.userId, (billableByMember.get(entry.userId) ?? 0) + entry.hours);
  }

  const plannedByMemberWeek = new Map<string, number>();
  for (const allocation of allocations) {
    const key = `${allocation.userId}:${weekKey(allocation.weekStart)}`;
    plannedByMemberWeek.set(key, (plannedByMemberWeek.get(key) ?? 0) + allocation.plannedHours);
  }

  const capacity = members.map((member) => {
    let hoursUsed = 0;
    let plannedHours = 0;
    let forecastHours = 0;
    for (const weekStart of weekStarts) {
      const key = `${member.userId}:${weekKey(weekStart)}`;
      const actual = actualByMemberWeek.get(key) ?? 0;
      const planned = plannedByMemberWeek.get(key) ?? 0;
      hoursUsed += actual;
      plannedHours += planned;
      forecastHours += weekStart >= currentWeekStart ? Math.max(actual, planned) : actual;
    }
    const capacityForPeriod = member.weeklyCapacityHours * weeks;
    const utilizationPct = capacityForPeriod > 0 ? Math.round((hoursUsed / capacityForPeriod) * 100) : 0;
    const forecastUtilizationPct = capacityForPeriod > 0 ? Math.round((forecastHours / capacityForPeriod) * 100) : 0;

    return {
      userId: member.userId,
      name: member.user.name ?? "Sem nome",
      image: member.user.image,
      role: member.role,
      weeklyCapacityHours: member.weeklyCapacityHours,
      capacityForPeriod,
      hoursUsed,
      billableHours: billableByMember.get(member.userId) ?? 0,
      plannedHours,
      forecastHours,
      utilizationPct,
      forecastUtilizationPct,
      status: capacityStatus(forecastUtilizationPct),
    };
  });

  return NextResponse.json({
    weekStart: currentWeekStart,
    weekStarts,
    weeks,
    members: capacity,
    allocations: allocations.map((allocation) => ({
      id: allocation.id,
      userId: allocation.userId,
      weekStart: allocation.weekStart,
      plannedHours: allocation.plannedHours,
      stageId: allocation.stage.id,
      stageName: allocation.stage.name,
      projectId: allocation.stage.project.id,
      projectName: allocation.stage.project.name,
    })),
    projects,
    teamAverageUtilization: capacity.length
      ? Math.round(capacity.reduce((sum, member) => sum + member.forecastUtilizationPct, 0) / capacity.length)
      : 0,
  });
}
