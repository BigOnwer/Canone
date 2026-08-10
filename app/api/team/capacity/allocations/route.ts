import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/app/lib/prisma";
import { requireAuth, isAuthError } from "@/app/lib/auth-helpers";
import { requirePlanFeature } from "@/app/lib/billing";

const allocationSchema = z.object({
  userId: z.string().min(1),
  stageId: z.string().min(1),
  weekStart: z.coerce.date(),
  plannedHours: z.number().positive().max(168),
});

function startOfWeek(value: Date) {
  const date = new Date(value);
  const daysSinceMonday = (date.getDay() + 6) % 7;
  date.setDate(date.getDate() - daysSinceMonday);
  date.setHours(0, 0, 0, 0);
  return date;
}

export async function POST(req: NextRequest) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;
  const planAccess = await requirePlanFeature(ctx.studioId, "capacity");
  if (planAccess) return planAccess;

  const parsed = allocationSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Dados inválidos." }, { status: 400 });

  const weekStart = startOfWeek(parsed.data.weekStart);
  if (weekStart < startOfWeek(new Date())) {
    return NextResponse.json({ error: "A alocação deve ser para a semana atual ou uma semana futura." }, { status: 400 });
  }

  const [member, stage] = await Promise.all([
    prisma.studioMember.findFirst({ where: { studioId: ctx.studioId, userId: parsed.data.userId }, select: { userId: true } }),
    prisma.stage.findFirst({ where: { id: parsed.data.stageId, project: { studioId: ctx.studioId } }, select: { id: true } }),
  ]);
  if (!member) return NextResponse.json({ error: "Colaborador não encontrado neste escritório." }, { status: 404 });
  if (!stage) return NextResponse.json({ error: "Etapa não encontrada neste escritório." }, { status: 404 });

  const allocation = await prisma.plannedAllocation.upsert({
    where: { stageId_userId_weekStart: { stageId: stage.id, userId: member.userId, weekStart } },
    create: { stageId: stage.id, userId: member.userId, weekStart, plannedHours: parsed.data.plannedHours },
    update: { plannedHours: parsed.data.plannedHours },
  });

  return NextResponse.json(allocation, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;

  const parsed = z.object({ id: z.string().min(1) }).safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "id é obrigatório." }, { status: 400 });

  const allocation = await prisma.plannedAllocation.findFirst({
    where: { id: parsed.data.id, stage: { project: { studioId: ctx.studioId } } },
    select: { id: true },
  });
  if (!allocation) return NextResponse.json({ error: "Alocação não encontrada." }, { status: 404 });

  await prisma.plannedAllocation.delete({ where: { id: allocation.id } });
  return NextResponse.json({ message: "Alocação removida." });
}
