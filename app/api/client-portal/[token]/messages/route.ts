import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { requirePlanFeature } from "@/app/lib/billing";
import { z } from "zod";

type Params = { params: Promise<{ token: string }> };

async function getPortalProject(token: string) {
  const ct = await prisma.clientToken.findUnique({
    where: { token },
    select: { active: true, expiresAt: true, projectId: true, project: { select: { studioId: true } } },
  });
  if (!ct?.active || (ct.expiresAt && ct.expiresAt < new Date())) return null;
  return ct;
}

async function getOrCreateClientChannel(projectId: string, studioId: string) {
  let channel = await prisma.channel.findFirst({
    where: { projectId, type: "CLIENT" },
  });
  if (!channel) {
    // Find admin user to auto-add to channel
    const admin = await prisma.studioMember.findFirst({
      where: { studioId, role: "ADMIN" },
      select: { userId: true },
    });
    channel = await prisma.channel.create({
      data: {
        studioId,
        projectId,
        name: "Chat com Cliente",
        type: "CLIENT",
        ...(admin ? { members: { create: { userId: admin.userId } } } : {}),
      },
    });
  }
  return channel;
}

async function getOrCreateClientUser(projectId: string, clientName: string) {
  const email = `client-${projectId}@portal.arqflow`;
  return prisma.user.upsert({
    where: { email },
    create: { name: clientName, email, role: "CLIENTE" },
    update: { name: clientName },
  });
}

// GET — fetch messages from client channel
export async function GET(_req: NextRequest, { params }: Params) {
  const { token } = await params;
  const portal = await getPortalProject(token);
  if (!portal) return NextResponse.json({ error: "Link inválido" }, { status: 404 });

  const planAccess = await requirePlanFeature(portal.project.studioId, "clientPortal");
  if (planAccess) return planAccess;

  const channel = await prisma.channel.findFirst({
    where: { projectId: portal.projectId, type: "CLIENT" },
  });

  if (!channel) return NextResponse.json({ messages: [] });

  const messages = await prisma.message.findMany({
    where: { channelId: channel.id },
    include: { user: { select: { id: true, name: true, role: true } } },
    orderBy: { createdAt: "asc" },
    take: 100,
  });

  return NextResponse.json({ messages, channelId: channel.id });
}

// POST — client sends a message
const schema = z.object({
  content: z.string().min(1).max(2000),
  clientName: z.string().min(1).max(100),
});

export async function POST(req: NextRequest, { params }: Params) {
  const { token } = await params;
  const portal = await getPortalProject(token);
  if (!portal) return NextResponse.json({ error: "Link inválido" }, { status: 404 });

  const planAccess = await requirePlanFeature(portal.project.studioId, "clientPortal");
  if (planAccess) return planAccess;

  const body = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }

  const { content, clientName } = parsed.data;
  const channel = await getOrCreateClientChannel(portal.projectId, portal.project.studioId);
  const clientUser = await getOrCreateClientUser(portal.projectId, clientName);

  const message = await prisma.message.create({
    data: {
      channelId: channel.id,
      userId: clientUser.id,
      content,
      type: "TEXT",
      isFromClient: true,
      clientName,
    },
    include: { user: { select: { id: true, name: true, role: true } } },
  });

  return NextResponse.json(message, { status: 201 });
}
