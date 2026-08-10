import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { requireAuth, isAuthError } from "@/app/lib/auth-helpers";
import { z } from "zod";

const createSchema = z.object({
  name: z.string().min(2).max(50),
  type: z.enum(["TEAM", "PROJECT", "CLIENT"]).default("TEAM"),
  projectId: z.string().optional(),
});

export async function GET(req: NextRequest) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;

  const { searchParams } = new URL(req.url);
  const projectId = searchParams.get("projectId");

  const channels = await prisma.channel.findMany({
    where: {
      studioId: ctx.studioId,
      ...(projectId ? { projectId } : {}),
    },
    include: {
      members: {
        include: { user: { select: { id: true, name: true, image: true } } },
      },
      messages: {
        orderBy: { createdAt: "desc" },
        take: 1,
        include: { user: { select: { id: true, name: true } } },
      },
      _count: { select: { messages: true } },
    },
    orderBy: { createdAt: "asc" },
  });

  // Add unread count per channel for current user
  const withUnread = await Promise.all(
    channels.map(async (ch: any) => {
      const membership = await prisma.channelMember.findUnique({
        where: { channelId_userId: { channelId: ch.id, userId: ctx.userId } },
        select: { lastRead: true },
      });
      const unread = membership
        ? await prisma.message.count({
            where: { channelId: ch.id, createdAt: { gt: membership.lastRead } },
          })
        : ch._count.messages;
      return { ...ch, unread };
    })
  );

  return NextResponse.json(withUnread);
}

export async function POST(req: NextRequest) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;

  const body = await req.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }

  const { name, type, projectId } = parsed.data;

  // Validate project belongs to studio
  if (projectId) {
    const proj = await prisma.project.findFirst({ where: { id: projectId, studioId: ctx.studioId } });
    if (!proj) return NextResponse.json({ error: "Projeto não encontrado" }, { status: 404 });
  }

  const channel = await prisma.channel.create({
    data: {
      studioId: ctx.studioId,
      projectId: projectId ?? null,
      name,
      type,
      members: { create: { userId: ctx.userId } },
    },
    include: {
      members: { include: { user: { select: { id: true, name: true } } } },
      _count: { select: { messages: true } },
    },
  });

  return NextResponse.json(channel, { status: 201 });
}
