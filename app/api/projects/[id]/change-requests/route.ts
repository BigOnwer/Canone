import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { isAuthError, requireAuth, requireProjectAccess } from "@/app/lib/auth-helpers";
import { requirePlanFeature } from "@/app/lib/billing";
import { z } from "zod";

type Params = { params: Promise<{ id: string }> };

const createSchema = z.object({
  title: z.string().trim().min(3).max(140),
  description: z.string().trim().min(10).max(4000),
  impactHours: z.number().min(0).max(10_000).default(0),
  impactAmount: z.number().min(0).max(10_000_000).default(0),
  impactDays: z.number().int().min(0).max(3650).default(0),
});

export async function GET(_request: NextRequest, { params }: Params) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;

  const planAccess = await requirePlanFeature(ctx.studioId, "clientPortal");
  if (planAccess) return planAccess;

  const { id } = await params;
  const access = await requireProjectAccess(id, ctx.studioId);
  if (access instanceof NextResponse) return access;

  const changes = await prisma.changeRequest.findMany({
    where: { projectId: id },
    include: { requestedBy: { select: { id: true, name: true } } },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json(changes);
}

export async function POST(request: NextRequest, { params }: Params) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;

  const planAccess = await requirePlanFeature(ctx.studioId, "clientPortal");
  if (planAccess) return planAccess;

  const { id } = await params;
  const access = await requireProjectAccess(id, ctx.studioId);
  if (access instanceof NextResponse) return access;

  const parsed = createSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });

  const change = await prisma.changeRequest.create({
    data: { projectId: id, requestedById: ctx.userId, ...parsed.data },
    include: { requestedBy: { select: { id: true, name: true } } },
  });
  return NextResponse.json(change, { status: 201 });
}
