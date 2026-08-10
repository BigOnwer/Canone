import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { requireAuth, isAuthError, requireProjectAccess } from "@/app/lib/auth-helpers";
import { recordProjectActivity } from "@/app/lib/project-activity";
import { z } from "zod";

const updateSchema = z.object({
  name: z.string().min(2).optional(), description: z.string().optional(),
  status: z.enum(["PENDENTE", "EM_ANDAMENTO", "APROVACAO", "APROVADO", "REPROVADO"]).optional(),
  progress: z.number().min(0).max(100).optional(), order: z.number().optional(),
  estimatedHours: z.number().min(0).nullish(), startDate: z.string().optional(), endDate: z.string().optional(),
  dependsOnIds: z.array(z.string()).optional(),
  deliverables: z.array(z.object({ id: z.string().optional(), name: z.string(), done: z.boolean().optional() })).optional(),
});
type Params = { params: Promise<{ id: string; stageId: string }> };
const dayMs = 86_400_000;

function hasCycle(stageId: string, dependencies: Map<string, string[]>) {
  const visit = (current: string, path: Set<string>): boolean => {
    if (path.has(current)) return true;
    const nextPath = new Set(path); nextPath.add(current);
    return (dependencies.get(current) ?? []).some((dependency) => visit(dependency, nextPath));
  };
  return visit(stageId, new Set());
}

export async function GET(_request: NextRequest, { params }: Params) {
  const ctx = await requireAuth(); if (isAuthError(ctx)) return ctx;
  const { id, stageId } = await params;
  const access = await requireProjectAccess(id, ctx.studioId); if (access instanceof NextResponse) return access;
  const stage = await prisma.stage.findFirst({ where: { id: stageId, projectId: id }, include: { deliverables: true, comments: { include: { user: { select: { id: true, name: true, image: true } } }, orderBy: { createdAt: "desc" } } } });
  return stage ? NextResponse.json(stage) : NextResponse.json({ error: "Etapa não encontrada" }, { status: 404 });
}

export async function PATCH(request: NextRequest, { params }: Params) {
  const ctx = await requireAuth(); if (isAuthError(ctx)) return ctx;
  const { id, stageId } = await params;
  const access = await requireProjectAccess(id, ctx.studioId); if (access instanceof NextResponse) return access;
  const parsed = updateSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });

  const current = await prisma.stage.findFirst({ where: { id: stageId, projectId: id } });
  if (!current) return NextResponse.json({ error: "Etapa não encontrada" }, { status: 404 });
  const { deliverables, startDate, endDate, dependsOnIds, ...data } = parsed.data;
  const allStages = await prisma.stage.findMany({ where: { projectId: id }, select: { id: true, name: true, dependsOnIds: true, startDate: true, endDate: true, status: true } });
  const dependencies = dependsOnIds ? [...new Set(dependsOnIds)] : current.dependsOnIds;
  if (dependencies.includes(stageId) || dependencies.some((dependency) => !allStages.some((stage) => stage.id === dependency))) return NextResponse.json({ error: "Dependência inválida para esta etapa." }, { status: 400 });
  const dependencyMap = new Map(allStages.map((stage) => [stage.id, stage.id === stageId ? dependencies : stage.dependsOnIds]));
  if (hasCycle(stageId, dependencyMap)) return NextResponse.json({ error: "Essa dependência criaria um ciclo no cronograma." }, { status: 400 });

  const nextStart = startDate !== undefined ? (startDate ? new Date(`${startDate}T12:00:00`) : null) : current.startDate;
  const nextEnd = endDate !== undefined ? (endDate ? new Date(`${endDate}T12:00:00`) : null) : current.endDate;
  if (nextStart && nextEnd && nextEnd < nextStart) return NextResponse.json({ error: "O término deve ser posterior ao início." }, { status: 400 });

  const result = await prisma.$transaction(async (tx) => {
    const stage = await tx.stage.update({ where: { id: stageId }, data: { ...data, ...(startDate !== undefined ? { startDate: nextStart } : {}), ...(endDate !== undefined ? { endDate: nextEnd } : {}), ...(dependsOnIds !== undefined ? { dependsOnIds: dependencies } : {}) } });
    if (deliverables) for (const item of deliverables) {
      if (item.id) await tx.deliverable.updateMany({ where: { id: item.id, stageId }, data: { ...(item.name ? { name: item.name } : {}), ...(item.done !== undefined ? { done: item.done } : {}) } });
      else await tx.deliverable.create({ data: { stageId, name: item.name, done: item.done ?? false } });
    }
    const scheduled = await tx.stage.findMany({ where: { projectId: id }, select: { id: true, name: true, dependsOnIds: true, startDate: true, endDate: true } });
    const byId = new Map(scheduled.map((item) => [item.id, item]));
    const shifted: string[] = [];
    const propagate = async (parentId: string) => {
      const parent = byId.get(parentId);
      if (!parent?.endDate) return;
      for (const child of Array.from(byId.values()).filter((item) => item.dependsOnIds.includes(parentId) && item.startDate && item.endDate)) {
        const childStart = child.startDate;
        const childEnd = child.endDate;
        if (!childStart || !childEnd) continue;
        const requiredStart = new Date(parent.endDate.getTime() + dayMs);
        if (childStart >= requiredStart) continue;
        const shiftMs = requiredStart.getTime() - childStart.getTime();
        const moved = await tx.stage.update({ where: { id: child.id }, data: { startDate: requiredStart, endDate: new Date(childEnd.getTime() + shiftMs) } });
        byId.set(child.id, { ...child, startDate: moved.startDate, endDate: moved.endDate });
        shifted.push(child.id); await propagate(child.id);
      }
    };
    await propagate(stageId);
    const statuses = await tx.stage.findMany({ where: { projectId: id }, select: { status: true } });
    await tx.project.update({ where: { id }, data: { progress: statuses.length ? Math.round(statuses.filter((item) => item.status === "APROVADO").length / statuses.length * 100) : 0 } });
    return { stage, shifted };
  });
  await recordProjectActivity({ projectId: id, actorId: ctx.userId, type: "STAGE_UPDATED", message: result.shifted.length ? `Cronograma de ${current.name} atualizado; ${result.shifted.length} etapa(s) dependente(s) foram reprogramadas.` : `Etapa ${current.name} atualizada.`, metadata: { stageId, shiftedStageIds: result.shifted } });
  return NextResponse.json({ ...result.stage, shiftedStageIds: result.shifted });
}

export async function DELETE(_request: NextRequest, { params }: Params) {
  const ctx = await requireAuth(); if (isAuthError(ctx)) return ctx;
  const { id, stageId } = await params;
  const access = await requireProjectAccess(id, ctx.studioId); if (access instanceof NextResponse) return access;
  const stage = await prisma.stage.findFirst({ where: { id: stageId, projectId: id }, select: { name: true } });
  if (!stage) return NextResponse.json({ error: "Etapa não encontrada" }, { status: 404 });
  await prisma.stage.delete({ where: { id: stageId } });
  await recordProjectActivity({ projectId: id, actorId: ctx.userId, type: "STAGE_DELETED", message: `Etapa ${stage.name} removida.` });
  return NextResponse.json({ message: "Etapa removida" });
}
