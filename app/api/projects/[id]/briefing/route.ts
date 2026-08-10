import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { requireAuth, isAuthError, requireProjectAccess } from "@/app/lib/auth-helpers";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;
  const { id } = await params;

  const access = await requireProjectAccess(id, ctx.studioId);
  if (access instanceof NextResponse) return access;

  const briefing = await prisma.briefing.findUnique({ where: { projectId: id } });
  if (!briefing) return NextResponse.json({ data: null }, { status: 200 });
  return NextResponse.json(briefing);
}

export async function PUT(req: NextRequest, { params }: Params) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;
  const { id } = await params;

  const access = await requireProjectAccess(id, ctx.studioId);
  if (access instanceof NextResponse) return access;

  const body = await req.json();
  if (!body.data || typeof body.data !== "object") {
    return NextResponse.json({ error: "Campo 'data' obrigatório" }, { status: 400 });
  }

  const briefing = await prisma.briefing.upsert({
    where: { projectId: id },
    create: { projectId: id, data: body.data },
    update: { data: body.data },
  });

  // Update project status to CONCEITO when briefing is filled
  await prisma.project.update({
    where: { id },
    data: { status: "CONCEITO" },
  });

  return NextResponse.json(briefing);
}
