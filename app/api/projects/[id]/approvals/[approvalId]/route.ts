import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isAuthError, requireAuth, requireProjectAccess } from "@/app/lib/auth-helpers";
import { requirePlanFeature } from "@/app/lib/billing";
import { prisma } from "@/app/lib/prisma";
import { recordProjectActivity } from "@/app/lib/project-activity";

type Params = { params: Promise<{ id: string; approvalId: string }> };

const decisionSchema = z.object({
  action: z.enum(["approve", "reject"]),
  feedback: z.string().max(2000).optional(),
  signerName: z.string().min(2),
});

export async function PATCH(request: NextRequest, { params }: Params) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;

  const planAccess = await requirePlanFeature(ctx.studioId, "clientPortal");
  if (planAccess) return planAccess;

  const { id, approvalId } = await params;
  const access = await requireProjectAccess(id, ctx.studioId);
  if (access instanceof NextResponse) return access;

  const parsed = decisionSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Decisão inválida." }, { status: 400 });
  }

  const item = await prisma.formalApproval.findFirst({
    where: { id: approvalId, projectId: id, status: "PENDING" },
  });
  if (!item) {
    return NextResponse.json(
      { error: "Aprovação não encontrada ou já decidida." },
      { status: 404 },
    );
  }

  const updated = await prisma.formalApproval.update({
    where: { id: approvalId },
    data: {
      status: parsed.data.action === "approve" ? "APPROVED" : "REJECTED",
      feedback: parsed.data.feedback,
      signerName: parsed.data.signerName,
      signerIp: request.headers.get("x-forwarded-for")?.split(",")[0] ?? null,
      decidedAt: new Date(),
      decidedById: ctx.userId,
    },
  });

  await recordProjectActivity({
    projectId: id,
    actorId: ctx.userId,
    type: "FORMAL_APPROVAL_DECIDED",
    message: `${parsed.data.signerName} ${parsed.data.action === "approve" ? "aprovou" : "rejeitou"} formalmente: ${item.title}.`,
  });
  return NextResponse.json(updated);
}
