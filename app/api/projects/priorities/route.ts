import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isAuthError, requireAuth, requireBillingAccess } from "@/app/lib/auth-helpers";
import { getProjectAccessPolicy } from "@/app/lib/billing";
import { prisma } from "@/app/lib/prisma";

const prioritySchema = z.object({
  projectIds: z.array(z.string().min(1)).refine(
    (ids) => new Set(ids).size === ids.length,
    "A lista de prioridades contém projetos duplicados.",
  ),
});

export async function PATCH(request: NextRequest) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;

  const permissionError = await requireBillingAccess(ctx);
  if (permissionError) return permissionError;

  const parsed = prioritySchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }

  const policy = await getProjectAccessPolicy(ctx.studioId);
  if (!policy.paymentPaused) {
    return NextResponse.json(
      {
        error: "A seleção de prioridades só é necessária enquanto o pagamento da assinatura estiver pendente.",
        code: "SUBSCRIPTION_NOT_PAUSED",
      },
      { status: 409 },
    );
  }

  if (parsed.data.projectIds.length > policy.priorityLimit) {
    return NextResponse.json(
      {
        error: `O plano gratuito permite manter até ${policy.priorityLimit} projetos ativos como prioridade.`,
        code: "PRIORITY_LIMIT_EXCEEDED",
        priorityLimit: policy.priorityLimit,
      },
      { status: 400 },
    );
  }

  try {
    await prisma.$transaction(async (transaction) => {
      await transaction.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${ctx.studioId}))`;

      const selectedProjects = parsed.data.projectIds.length
        ? await transaction.project.findMany({
            where: {
              studioId: ctx.studioId,
              id: { in: parsed.data.projectIds },
              status: { notIn: ["ENTREGUE", "CANCELADO"] },
            },
            select: { id: true },
          })
        : [];

      if (selectedProjects.length !== parsed.data.projectIds.length) {
        throw new Error("INVALID_PRIORITY_PROJECT");
      }

      await transaction.project.updateMany({
        where: { studioId: ctx.studioId, isPriority: true },
        data: { isPriority: false },
      });

      if (parsed.data.projectIds.length) {
        await transaction.project.updateMany({
          where: { studioId: ctx.studioId, id: { in: parsed.data.projectIds } },
          data: { isPriority: true },
        });
      }
    });
  } catch (error) {
    if (error instanceof Error && error.message === "INVALID_PRIORITY_PROJECT") {
      return NextResponse.json(
        { error: "Selecione apenas projetos ativos que pertençam ao seu estúdio." },
        { status: 400 },
      );
    }
    throw error;
  }

  return NextResponse.json({
    projectIds: parsed.data.projectIds,
    selectedPriorityCount: parsed.data.projectIds.length,
    priorityLimit: policy.priorityLimit,
  });
}
