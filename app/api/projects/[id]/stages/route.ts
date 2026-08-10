import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { requireAuth, isAuthError, requireProjectAccess } from "@/app/lib/auth-helpers";
import { z } from "zod";

const createSchema = z.object({
  name: z.string().min(2),
  description: z.string().optional(),
  order: z.number().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  deliverables: z.array(z.string()).default([]),
});

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;
  const { id } = await params;

  const access = await requireProjectAccess(id, ctx.studioId);
  if (access instanceof NextResponse) return access;

  const stages = await prisma.stage.findMany({
    where: { projectId: id },
    include: { deliverables: true },
    orderBy: { order: "asc" },
  });

  return NextResponse.json(stages);
}

export async function POST(req: NextRequest, { params }: Params) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;
  const { id } = await params;

  const access = await requireProjectAccess(id, ctx.studioId);
  if (access instanceof NextResponse) return access;

  const body = await req.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }

  const { deliverables, startDate, endDate, ...data } = parsed.data;

  // Auto-assign order if not provided
  if (data.order === undefined) {
    const last = await prisma.stage.findFirst({
      where: { projectId: id },
      orderBy: { order: "desc" },
      select: { order: true },
    });
    data.order = (last?.order ?? -1) + 1;
  }

  const stage = await prisma.stage.create({
    data: {
      projectId: id,
      ...data,
      startDate: startDate ? new Date(startDate) : null,
      endDate: endDate ? new Date(endDate) : null,
      deliverables: {
        create: deliverables.map(name => ({ name })),
      },
    },
    include: { deliverables: true },
  });

  return NextResponse.json(stage, { status: 201 });
}
