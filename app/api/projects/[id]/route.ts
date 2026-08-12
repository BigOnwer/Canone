import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { requireAuth, isAuthError, requireProjectAccess } from "@/app/lib/auth-helpers";
import { z } from "zod";
import { checkPlanFeature } from "@/app/lib/billing";

const updateSchema = z.object({
  name: z.string().min(2).optional(),
  clientName: z.string().min(2).optional(),
  clientEmail: z.string().email().optional().or(z.literal("")),
  clientPhone: z.string().optional(),
  type: z.enum(["residencial", "comercial", "corporativo"]).optional(),
  status: z.enum(["BRIEFING","CONCEITO","ANTEPROJETO","EXECUTIVO","OBRA","ENTREGUE","PAUSADO","CANCELADO"]).optional(),
  progress: z.number().min(0).max(100).optional(),
  budget: z.number().min(0).optional(),
  spent: z.number().min(0).optional(),
  area: z.number().optional(),
  address: z.string().optional(),
  description: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  tags: z.array(z.string()).optional(),
});

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;
  const { id } = await params;

  const access = await requireProjectAccess(id, ctx.studioId);
  if (access instanceof NextResponse) return access;

  const [timeAccess, quoteAccess] = await Promise.all([
    checkPlanFeature(ctx.studioId, "timeTracking"),
    checkPlanFeature(ctx.studioId, "quotes"),
  ]);

  const project = await prisma.project.findFirst({
    where: { id, studioId: ctx.studioId },
    include: {
      stages: {
        orderBy: { order: "asc" },
        include: { deliverables: true, comments: { include: { user: { select: { id: true, name: true, image: true } } }, orderBy: { createdAt: "desc" } } },
      },
      ...(timeAccess.allowed
        ? {
            timeEntries: {
              include: { user: { select: { id: true, name: true } } },
              orderBy: { date: "desc" as const },
              take: 20,
            },
          }
        : {}),
      ...(quoteAccess.allowed
        ? {
            quotes: {
              include: { supplier: true, items: true },
              orderBy: { createdAt: "desc" as const },
            },
          }
        : {}),
      briefing: true,
      comments: {
        where: { stageId: null },
        include: { user: { select: { id: true, name: true, image: true } } },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!project) {
    return NextResponse.json({ error: "Projeto não encontrado" }, { status: 404 });
  }

  return NextResponse.json(project);
}

export async function PATCH(req: NextRequest, { params }: Params) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;
  const { id } = await params;

  const access = await requireProjectAccess(id, ctx.studioId);
  if (access instanceof NextResponse) return access;

  const body = await req.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }

  const { startDate, endDate, ...rest } = parsed.data;

  const updated = await prisma.project.update({
    where: { id },
    data: {
      ...rest,
      ...(rest.status && ["ENTREGUE", "CANCELADO"].includes(rest.status) && { isPriority: false }),
      ...(startDate !== undefined && { startDate: startDate ? new Date(startDate) : null }),
      ...(endDate !== undefined && { endDate: endDate ? new Date(endDate) : null }),
    },
  });

  return NextResponse.json(updated);
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;
  const { id } = await params;

  const access = await requireProjectAccess(id, ctx.studioId);
  if (access instanceof NextResponse) return access;

  await prisma.project.delete({ where: { id } });
  return NextResponse.json({ message: "Projeto removido" });
}
