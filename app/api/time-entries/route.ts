import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { requireAuth, isAuthError } from "@/app/lib/auth-helpers";
import { recalculateProjectSpent } from "@/app/lib/profitability";
import { z } from "zod";
import { requirePlanFeature } from "@/app/lib/billing";

const createSchema = z.object({
  projectId: z.string(),
  stageId: z.string().nullish(),
  date: z.string(),
  hours: z.number().min(0.25).max(24),
  description: z.string().min(3),
  billable: z.boolean().default(true),
  category: z.string().default("Projeto"),
});

export async function GET(req: NextRequest) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;
  const planAccess = await requirePlanFeature(ctx.studioId, "timeTracking");
  if (planAccess) return planAccess;

  const { searchParams } = new URL(req.url);
  const projectId = searchParams.get("projectId");
  const stageId = searchParams.get("stageId");
  const from = searchParams.get("from");
  const to = searchParams.get("to");
  const userId = searchParams.get("userId");

  const entries = await prisma.timeEntry.findMany({
    where: {
      project: { studioId: ctx.studioId },
      ...(projectId && { projectId }),
      ...(stageId && { stageId }),
      ...(userId && { userId }),
      ...(from || to
        ? {
            date: {
              ...(from && { gte: new Date(from) }),
              ...(to && { lte: new Date(to) }),
            },
          }
        : {}),
    },
    include: {
      user: { select: { id: true, name: true, image: true } },
      project: { select: { id: true, name: true } },
      stage: { select: { id: true, name: true } },
    },
    orderBy: { date: "desc" },
    take: 100,
  });

  const totalHours = entries.reduce((s: number, e: any) => s + e.hours, 0);
  const billableHours = entries.filter((e: any) => e.billable).reduce((s: number, e: any) => s + e.hours, 0);
  // Custo real e valor faturável — só possíveis agora que TimeEntry guarda o
  // snapshot de hourlyCost/billableRate no momento do lançamento.
  const totalCost = entries.reduce((s: number, e: any) => s + e.hours * (e.hourlyCost ?? 0), 0);
  const totalBilled = entries.reduce((s: number, e: any) => s + e.hours * (e.billableRate ?? 0), 0);

  return NextResponse.json({ entries, totalHours, billableHours, totalCost, totalBilled });
}

export async function POST(req: NextRequest) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;
  const planAccess = await requirePlanFeature(ctx.studioId, "timeTracking");
  if (planAccess) return planAccess;

  const body = await req.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }

  // Verify project belongs to studio
  const project = await prisma.project.findFirst({
    where: { id: parsed.data.projectId, studioId: ctx.studioId },
  });
  if (!project) {
    return NextResponse.json({ error: "Projeto não encontrado" }, { status: 404 });
  }

  // Snapshot do custo/valor da hora no momento do lançamento — rates mudam
  // com o tempo, e o histórico precisa refletir o valor vigente naquele dia,
  // não o valor atual do colaborador.
  const member = await prisma.studioMember.findUnique({
    where: { userId: ctx.userId },
    select: { hourlyCost: true, billableRate: true },
  });

  const { stageId, ...rest } = parsed.data;

  const entry = await prisma.timeEntry.create({
    data: {
      userId: ctx.userId,
      ...rest,
      stageId: stageId ?? null,
      date: new Date(parsed.data.date),
      hourlyCost: member?.hourlyCost ?? 0,
      billableRate: member?.billableRate ?? 0,
    },
    include: {
      user: { select: { id: true, name: true } },
      project: { select: { id: true, name: true } },
      stage: { select: { id: true, name: true } },
    },
  });

  // Mantém Project.spent sempre refletindo o custo real — é o que conecta
  // Horas a Orçamentos/Dashboard sem precisar de job assíncrono.
  await recalculateProjectSpent(parsed.data.projectId);

  return NextResponse.json(entry, { status: 201 });
}
