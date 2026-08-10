import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { requirePlanFeature } from "@/app/lib/billing";

type Params = { params: Promise<{ token: string }> };

async function getPortal(token: string) {
  const ct = await prisma.clientToken.findUnique({
    where: { token },
    select: { active: true, expiresAt: true, projectId: true, project: { select: { studioId: true } } },
  });
  return ct?.active && (!ct.expiresAt || ct.expiresAt >= new Date()) ? ct : null;
}

export async function GET(_req: NextRequest, { params }: Params) {
  const { token } = await params;
  const portal = await getPortal(token);
  if (!portal) return NextResponse.json({ error: "Link inválido" }, { status: 404 });

  const planAccess = await requirePlanFeature(portal.project.studioId, "clientPortal");
  if (planAccess) return planAccess;

  const briefing = await prisma.briefing.findUnique({
    where: { projectId: portal.projectId },
  });
  return NextResponse.json({ briefing, projectId: portal.projectId });
}

export async function PUT(req: NextRequest, { params }: Params) {
  const { token } = await params;
  const portal = await getPortal(token);
  if (!portal) return NextResponse.json({ error: "Link inválido" }, { status: 404 });

  const planAccess = await requirePlanFeature(portal.project.studioId, "clientPortal");
  if (planAccess) return planAccess;

  const body = await req.json();
  if (!body.data || typeof body.data !== "object") {
    return NextResponse.json({ error: "Campo 'data' obrigatório" }, { status: 400 });
  }

  const briefing = await prisma.briefing.upsert({
    where: { projectId: portal.projectId },
    create: { projectId: portal.projectId, data: body.data },
    update: { data: body.data },
  });

  // Move project to CONCEITO when briefing submitted
  await prisma.project.update({
    where: { id: portal.projectId },
    data: { status: "CONCEITO" },
  });

  // Auto-advance first stage if still in BRIEFING
  await prisma.stage.updateMany({
    where: { projectId: portal.projectId, order: 0, status: "EM_ANDAMENTO" },
    data: { status: "APROVACAO", progress: 100 },
  });

  return NextResponse.json(briefing);
}
