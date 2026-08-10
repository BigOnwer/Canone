import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { requireAuth, isAuthError, requireProjectAccess } from "@/app/lib/auth-helpers";
import { z } from "zod";
import { requirePlanFeature } from "@/app/lib/billing";

type Params = { params: Promise<{ id: string }> };

// GET — get existing token (or create one)
export async function GET(_req: NextRequest, { params }: Params) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;
  const planAccess = await requirePlanFeature(ctx.studioId, "clientPortal");
  if (planAccess) return planAccess;
  const { id } = await params;

  const access = await requireProjectAccess(id, ctx.studioId);
  if (access instanceof NextResponse) return access;

  const token = await prisma.clientToken.upsert({
    where: { projectId: id },
    create: { projectId: id },
    update: {},
  });

  return NextResponse.json(token);
}

// POST — regenerate token
export async function POST(_req: NextRequest, { params }: Params) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;
  const planAccess = await requirePlanFeature(ctx.studioId, "clientPortal");
  if (planAccess) return planAccess;
  const { id } = await params;

  const access = await requireProjectAccess(id, ctx.studioId);
  if (access instanceof NextResponse) return access;

  // Delete old and create new
  await prisma.clientToken.deleteMany({ where: { projectId: id } });
  const token = await prisma.clientToken.create({ data: { projectId: id } });

  return NextResponse.json(token);
}

// DELETE — deactivate portal
export async function DELETE(_req: NextRequest, { params }: Params) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;
  const { id } = await params;

  const access = await requireProjectAccess(id, ctx.studioId);
  if (access instanceof NextResponse) return access;

  await prisma.clientToken.updateMany({
    where: { projectId: id },
    data: { active: false },
  });

  return NextResponse.json({ message: "Portal desativado" });
}

export async function PATCH(request: NextRequest, { params }: Params) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;
  const planAccess = await requirePlanFeature(ctx.studioId, "clientPortal");
  if (planAccess) return planAccess;
  const { id } = await params;
  const access = await requireProjectAccess(id, ctx.studioId);
  if (access instanceof NextResponse) return access;
  const parsed = z.object({ expiresAt: z.string().datetime().nullable() }).safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Data de expiração inválida." }, { status: 400 });
  const token = await prisma.clientToken.update({ where: { projectId: id }, data: { expiresAt: parsed.data.expiresAt ? new Date(parsed.data.expiresAt) : null } });
  return NextResponse.json(token);
}
