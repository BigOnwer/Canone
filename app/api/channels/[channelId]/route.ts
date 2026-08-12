import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { requireAuth, isAuthError, requireAdmin, requireProjectAccess } from "@/app/lib/auth-helpers";

type Params = { params: Promise<{ channelId: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;
  const { channelId } = await params;

  const channel = await prisma.channel.findFirst({
    where: { id: channelId, studioId: ctx.studioId },
    include: {
      members: {
        include: { user: { select: { id: true, name: true, image: true } } },
      },
      project: { select: { id: true, name: true } },
    },
  });

  if (!channel) return NextResponse.json({ error: "Canal não encontrado" }, { status: 404 });
  if (channel.projectId) {
    const access = await requireProjectAccess(channel.projectId, ctx.studioId);
    if (access instanceof NextResponse) return access;
  }
  return NextResponse.json(channel);
}

// Add member to channel
export async function POST(req: NextRequest, { params }: Params) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;
  const { channelId } = await params;

  const channel = await prisma.channel.findFirst({ where: { id: channelId, studioId: ctx.studioId } });
  if (!channel) return NextResponse.json({ error: "Canal não encontrado" }, { status: 404 });

  if (channel.projectId) {
    const access = await requireProjectAccess(channel.projectId, ctx.studioId);
    if (access instanceof NextResponse) return access;
  }

  const { userId } = await req.json();
  if (!userId) return NextResponse.json({ error: "userId obrigatório" }, { status: 400 });

  // Verify user belongs to studio
  const member = await prisma.studioMember.findFirst({
    where: { userId, studioId: ctx.studioId },
  });
  if (!member) return NextResponse.json({ error: "Usuário não é membro do estúdio" }, { status: 404 });

  const channelMember = await prisma.channelMember.upsert({
    where: { channelId_userId: { channelId, userId } },
    create: { channelId, userId },
    update: {},
    include: { user: { select: { id: true, name: true } } },
  });

  return NextResponse.json(channelMember, { status: 201 });
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;
  const { channelId } = await params;

  const adminCheck = requireAdmin(ctx);
  if (adminCheck) return adminCheck;

  const channel = await prisma.channel.findFirst({
    where: { id: channelId, studioId: ctx.studioId },
    select: { projectId: true },
  });
  if (channel?.projectId) {
    const access = await requireProjectAccess(channel.projectId, ctx.studioId);
    if (access instanceof NextResponse) return access;
  }

  await prisma.channel.deleteMany({ where: { id: channelId, studioId: ctx.studioId } });
  return NextResponse.json({ message: "Canal removido" });
}
