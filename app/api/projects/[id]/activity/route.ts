import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { requireAuth, isAuthError, requireProjectAccess } from "@/app/lib/auth-helpers";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, { params }: Params) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;
  const { id } = await params;
  const access = await requireProjectAccess(id, ctx.studioId);
  if (access instanceof NextResponse) return access;

  const activities = await prisma.projectActivity.findMany({
    where: { projectId: id },
    include: { actor: { select: { id: true, name: true, image: true } } },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  return NextResponse.json(activities);
}
