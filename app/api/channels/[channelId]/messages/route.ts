import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { requireAuth, isAuthError, requireProjectAccess } from "@/app/lib/auth-helpers";
import { z } from "zod";

const msgSchema = z.object({
  content: z.string().min(1).max(4000),
  type: z.enum(["TEXT", "FILE", "STATUS_UPDATE", "SYSTEM"]).default("TEXT"),
  fileUrl: z.string().optional(),
  fileName: z.string().optional(),
});

type Params = { params: Promise<{ channelId: string }> };

async function verifyAccess(channelId: string, studioId: string) {
  return prisma.channel.findFirst({
    where: { id: channelId, studioId },
  });
}

export async function GET(req: NextRequest, { params }: Params) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;
  const { channelId } = await params;

  const channel = await verifyAccess(channelId, ctx.studioId);
  if (!channel) return NextResponse.json({ error: "Canal não encontrado" }, { status: 404 });

  if (channel.projectId) {
    const access = await requireProjectAccess(channel.projectId, ctx.studioId);
    if (access instanceof NextResponse) return access;
  }

  const { searchParams } = new URL(req.url);
  const before = searchParams.get("before"); // cursor pagination
  const limit = Math.min(parseInt(searchParams.get("limit") ?? "50"), 100);

  const messages = await prisma.message.findMany({
    where: {
      channelId,
      ...(before ? { createdAt: { lt: new Date(before) } } : {}),
    },
    include: {
      user: { select: { id: true, name: true, image: true, role: true } },
    },
    orderBy: { createdAt: "desc" },
    take: limit,
  });

  // Mark as read
  await prisma.channelMember.upsert({
    where: { channelId_userId: { channelId, userId: ctx.userId } },
    create: { channelId, userId: ctx.userId, lastRead: new Date() },
    update: { lastRead: new Date() },
  });

  return NextResponse.json({
    messages: messages.reverse(),
    hasMore: messages.length === limit,
  });
}

export async function POST(req: NextRequest, { params }: Params) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;
  const { channelId } = await params;

  const channel = await verifyAccess(channelId, ctx.studioId);
  if (!channel) return NextResponse.json({ error: "Canal não encontrado" }, { status: 404 });

  if (channel.projectId) {
    const access = await requireProjectAccess(channel.projectId, ctx.studioId);
    if (access instanceof NextResponse) return access;
  }

  const body = await req.json();
  const parsed = msgSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }

  // Auto-join sender to channel if not member
  await prisma.channelMember.upsert({
    where: { channelId_userId: { channelId, userId: ctx.userId } },
    create: { channelId, userId: ctx.userId, lastRead: new Date() },
    update: { lastRead: new Date() },
  });

  const message = await prisma.message.create({
    data: {
      channelId,
      userId: ctx.userId,
      ...parsed.data,
    },
    include: {
      user: { select: { id: true, name: true, image: true, role: true } },
    },
  });

  return NextResponse.json(message, { status: 201 });
}
