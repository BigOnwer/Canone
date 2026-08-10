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

  const token = await prisma.briefingToken.upsert({
    where: { projectId: id },
    create: { projectId: id },
    update: {},
  });

  return NextResponse.json(token);
}

export async function POST(_req: NextRequest, { params }: Params) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;
  const { id } = await params;

  const access = await requireProjectAccess(id, ctx.studioId);
  if (access instanceof NextResponse) return access;

  await prisma.briefingToken.deleteMany({ where: { projectId: id } });
  const token = await prisma.briefingToken.create({
    data: { projectId: id },
  });

  return NextResponse.json(token);
}
