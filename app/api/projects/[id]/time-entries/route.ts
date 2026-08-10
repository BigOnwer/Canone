import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { requireAuth, isAuthError, requireProjectAccess } from "@/app/lib/auth-helpers";
import { recalculateProjectSpent, getStageHoursProgress } from "@/app/lib/profitability";
import { z } from "zod";
import { requirePlanFeature } from "@/app/lib/billing";

const createSchema = z.object({
  stageId: z.string().nullish(),
  date: z.string(),
  hours: z.number().min(0.25).max(24),
  description: z.string().min(3),
  billable: z.boolean().default(true),
  category: z.string().default("Projeto"),
});

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;
  const planAccess = await requirePlanFeature(ctx.studioId, "timeTracking");
  if (planAccess) return planAccess;
  const { id } = await params;

  const access = await requireProjectAccess(id, ctx.studioId);
  if (access instanceof NextResponse) return access;

  const entries = await prisma.timeEntry.findMany({
    where: { projectId: id },
    include: {
      user: { select: { id: true, name: true, image: true } },
      stage: { select: { id: true, name: true } },
    },
    orderBy: { date: "desc" },
  });

  const totalHours = entries.reduce((s: number, e: any) => s + e.hours, 0);
  const billableHours = entries.filter((e: any) => e.billable).reduce((s: number, e: any) => s + e.hours, 0);
  const totalCost = entries.reduce((s: number, e: any) => s + e.hours * (e.hourlyCost ?? 0), 0);
  const totalBilled = entries.reduce((s: number, e: any) => s + e.hours * (e.billableRate ?? 0), 0);

  return NextResponse.json({ entries, totalHours, billableHours, totalCost, totalBilled });
}

export async function POST(req: NextRequest, { params }: Params) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;
  const planAccess = await requirePlanFeature(ctx.studioId, "timeTracking");
  if (planAccess) return planAccess;
  const { id } = await params;

  const access = await requireProjectAccess(id, ctx.studioId);
  if (access instanceof NextResponse) return access;

  const body = await req.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }

  const member = await prisma.studioMember.findUnique({
    where: { userId: ctx.userId },
    select: { hourlyCost: true, billableRate: true },
  });

  const { stageId, ...rest } = parsed.data;

  const entry = await prisma.timeEntry.create({
    data: {
      projectId: id,
      userId: ctx.userId,
      ...rest,
      stageId: stageId ?? null,
      date: new Date(parsed.data.date),
      hourlyCost: member?.hourlyCost ?? 0,
      billableRate: member?.billableRate ?? 0,
    },
    include: {
      user: { select: { id: true, name: true } },
      stage: { select: { id: true, name: true } },
    },
  });

  await recalculateProjectSpent(id);

  // Alerta de estouro: se a etapa tem horas previstas e o lançamento ultrapassa
  // 90% do previsto, registra uma mensagem automática (STATUS_UPDATE) no canal
  // do projeto, se existir um.
  if (stageId) {
    const progress = await getStageHoursProgress(stageId);
    if (progress.estimatedHours && progress.pct !== null && progress.pct >= 90) {
      const channel = await prisma.channel.findFirst({
        where: { projectId: id, type: "TEAM" },
      });
      if (channel) {
        const stage = await prisma.stage.findUnique({ where: { id: stageId }, select: { name: true } });
        await prisma.message.create({
          data: {
            channelId: channel.id,
            userId: ctx.userId,
            type: "STATUS_UPDATE",
            content: progress.overBudget
              ? `⚠️ Etapa "${stage?.name}" ultrapassou as horas previstas (${progress.actualHours}h de ${progress.estimatedHours}h).`
              : `⚠️ Etapa "${stage?.name}" atingiu ${progress.pct}% das horas previstas (${progress.actualHours}h de ${progress.estimatedHours}h).`,
          },
        });
      }
    }
  }

  return NextResponse.json(entry, { status: 201 });
}
