import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/app/lib/prisma";
import { requireAuth, isAuthError, requireProjectAccess } from "@/app/lib/auth-helpers";
import { recordProjectActivity } from "@/app/lib/project-activity";

type Params = { params: Promise<{ id: string }> };
const memberSchema = z.object({ userId: z.string().min(1), permission: z.enum(["VIEWER", "EDITOR", "MANAGER"]) });

export async function GET(_request: NextRequest, { params }: Params) {
  const ctx = await requireAuth(); if (isAuthError(ctx)) return ctx;
  const { id } = await params; const access = await requireProjectAccess(id, ctx.studioId); if (access instanceof NextResponse) return access;
  const [members, studioMembers] = await Promise.all([
    prisma.projectMember.findMany({ where: { projectId: id }, include: { user: { select: { id: true, name: true, email: true, image: true } } } }),
    prisma.studioMember.findMany({ where: { studioId: ctx.studioId }, include: { user: { select: { id: true, name: true, email: true, image: true } } } }),
  ]);
  return NextResponse.json({ members, studioMembers: studioMembers.map((member) => member.user) });
}

export async function POST(request: NextRequest, { params }: Params) {
  const ctx = await requireAuth(); if (isAuthError(ctx)) return ctx;
  const { id } = await params; const access = await requireProjectAccess(id, ctx.studioId); if (access instanceof NextResponse) return access;
  const parsed = memberSchema.safeParse(await request.json()); if (!parsed.success) return NextResponse.json({ error: "Dados de permissão inválidos." }, { status: 400 });
  const studioMember = await prisma.studioMember.findFirst({ where: { studioId: ctx.studioId, userId: parsed.data.userId } });
  if (!studioMember) return NextResponse.json({ error: "Membro não pertence ao escritório." }, { status: 404 });
  const member = await prisma.$transaction(async (tx) => {
    const count = await tx.projectMember.count({ where: { projectId: id } });
    if (!count) await tx.projectMember.upsert({ where: { projectId_userId: { projectId: id, userId: ctx.userId } }, create: { projectId: id, userId: ctx.userId, permission: "MANAGER" }, update: { permission: "MANAGER" } });
    return tx.projectMember.upsert({ where: { projectId_userId: { projectId: id, userId: parsed.data.userId } }, create: { projectId: id, ...parsed.data }, update: { permission: parsed.data.permission }, include: { user: { select: { id: true, name: true, email: true } } } });
  });
  await recordProjectActivity({ projectId: id, actorId: ctx.userId, type: "PROJECT_PERMISSION", message: `Permissão de ${member.user.name ?? member.user.email} definida como ${member.permission}.` });
  return NextResponse.json(member);
}

export async function DELETE(request: NextRequest, { params }: Params) {
  const ctx = await requireAuth(); if (isAuthError(ctx)) return ctx;
  const { id } = await params; const access = await requireProjectAccess(id, ctx.studioId); if (access instanceof NextResponse) return access;
  const parsed = z.object({ userId: z.string().min(1) }).safeParse(await request.json()); if (!parsed.success) return NextResponse.json({ error: "userId é obrigatório." }, { status: 400 });
  await prisma.projectMember.deleteMany({ where: { projectId: id, userId: parsed.data.userId } });
  await recordProjectActivity({ projectId: id, actorId: ctx.userId, type: "PROJECT_PERMISSION", message: "Permissão específica removida." });
  return NextResponse.json({ message: "Permissão removida." });
}
