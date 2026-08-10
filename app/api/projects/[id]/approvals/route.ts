import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isAuthError, requireAuth, requireProjectAccess } from "@/app/lib/auth-helpers";
import { requirePlanFeature } from "@/app/lib/billing";
import { prisma } from "@/app/lib/prisma";
import { recordProjectActivity } from "@/app/lib/project-activity";

type Params = { params: Promise<{ id: string }> };

const createSchema = z.object({
  title: z.string().min(3),
  stageId: z.string().nullable().optional(),
  documentUrl: z.string().url().nullable().optional(),
});

async function authorizeProject(projectId: string) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;

  const planAccess = await requirePlanFeature(ctx.studioId, "clientPortal");
  if (planAccess) return planAccess;

  const projectAccess = await requireProjectAccess(projectId, ctx.studioId);
  if (projectAccess instanceof NextResponse) return projectAccess;
  return ctx;
}

export async function GET(_request: NextRequest, { params }: Params) {
  const { id } = await params;
  const ctx = await authorizeProject(id);
  if (ctx instanceof NextResponse) return ctx;

  const approvals = await prisma.formalApproval.findMany({
    where: { projectId: id },
    include: {
      requestedBy: { select: { name: true } },
      decidedBy: { select: { name: true } },
    },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json(approvals);
}

export async function POST(request: NextRequest, { params }: Params) {
  const { id } = await params;
  const ctx = await authorizeProject(id);
  if (ctx instanceof NextResponse) return ctx;

  const parsed = createSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Dados inválidos." }, { status: 400 });
  }

  const approval = await prisma.formalApproval.create({
    data: {
      projectId: id,
      requestedById: ctx.userId,
      title: parsed.data.title,
      stageId: parsed.data.stageId ?? null,
      documentUrl: parsed.data.documentUrl ?? null,
    },
  });
  await recordProjectActivity({
    projectId: id,
    actorId: ctx.userId,
    type: "FORMAL_APPROVAL_REQUESTED",
    message: `Aprovação formal solicitada: ${approval.title}.`,
  });
  return NextResponse.json(approval, { status: 201 });
}
