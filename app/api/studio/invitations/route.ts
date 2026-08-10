import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/app/lib/prisma";
import { checkPlanLimit } from "@/app/lib/billing";

const decisionSchema = z.object({
  invitationId: z.string().min(1),
  action: z.enum(["accept", "decline"]),
});

async function getSessionIdentity() {
  const session = await auth();
  if (!session?.user?.id || !session.user.email) return null;
  return { userId: session.user.id, email: session.user.email.trim().toLowerCase() };
}

export async function GET() {
  const identity = await getSessionIdentity();
  if (!identity) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const invitations = await prisma.studioInvitation.findMany({
    where: {
      email: identity.email,
      status: "PENDING",
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      role: true,
      expiresAt: true,
      createdAt: true,
      studio: { select: { id: true, name: true, logoUrl: true, plan: true } },
      invitedBy: { select: { name: true, email: true } },
    },
  });

  return NextResponse.json(invitations);
}

export async function PATCH(request: NextRequest) {
  const identity = await getSessionIdentity();
  if (!identity) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const parsed = decisionSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }

  const invitation = await prisma.studioInvitation.findFirst({
    where: {
      id: parsed.data.invitationId,
      email: identity.email,
      status: "PENDING",
    },
  });
  if (!invitation) return NextResponse.json({ error: "Convite não encontrado ou já respondido." }, { status: 404 });

  if (invitation.expiresAt <= new Date()) {
    await prisma.studioInvitation.update({ where: { id: invitation.id }, data: { status: "EXPIRED" } });
    return NextResponse.json({ error: "Este convite expirou. Peça ao administrador para reenviá-lo." }, { status: 410 });
  }

  if (parsed.data.action === "decline") {
    await prisma.studioInvitation.update({ where: { id: invitation.id }, data: { status: "DECLINED" } });
    return NextResponse.json({ message: "Convite recusado." });
  }

  const existingMembership = await prisma.studioMember.findUnique({
    where: { userId: identity.userId },
    select: { id: true },
  });
  if (existingMembership) {
    return NextResponse.json({ error: "Sua conta já pertence a um estúdio." }, { status: 409 });
  }

  const memberLimit = await checkPlanLimit(invitation.studioId, "members");
  if (!memberLimit.allowed) {
    return NextResponse.json(
      {
        error: `O estúdio atingiu o limite de ${memberLimit.limit} usuário(s) do plano ${memberLimit.plan}. Peça ao administrador para fazer upgrade.`,
        code: "PLAN_LIMIT_EXCEEDED",
        upgrade: true,
        resource: "members",
        current: memberLimit.current,
        limit: memberLimit.limit,
      },
      { status: 403 },
    );
  }

  try {
    await prisma.$transaction(async (transaction) => {
      await transaction.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${invitation.studioId}))`;

      if (memberLimit.limit !== -1) {
        const currentMembers = await transaction.studioMember.count({ where: { studioId: invitation.studioId } });
        if (currentMembers >= memberLimit.limit) throw new Error("PLAN_LIMIT_EXCEEDED");
      }
      const claimed = await transaction.studioInvitation.updateMany({
        where: { id: invitation.id, email: identity.email, status: "PENDING" },
        data: { status: "ACCEPTED", acceptedAt: new Date() },
      });
      if (claimed.count !== 1) throw new Error("INVITATION_ALREADY_DECIDED");

      await transaction.studioMember.create({
        data: {
          studioId: invitation.studioId,
          userId: identity.userId,
          role: invitation.role,
          hourlyCost: invitation.hourlyCost,
          billableRate: invitation.billableRate,
        },
      });

      await transaction.studioInvitation.updateMany({
        where: { email: identity.email, status: "PENDING", id: { not: invitation.id } },
        data: { status: "DECLINED" },
      });
    });
  } catch (error) {
    if (error instanceof Error && error.message === "PLAN_LIMIT_EXCEEDED") {
      return NextResponse.json(
        {
          error: `O estúdio atingiu o limite de ${memberLimit.limit} usuário(s) do plano ${memberLimit.plan}. Peça ao administrador para fazer upgrade.`,
          code: "PLAN_LIMIT_EXCEEDED",
          upgrade: true,
          resource: "members",
          limit: memberLimit.limit,
        },
        { status: 403 },
      );
    }
    if (error instanceof Error && error.message === "INVITATION_ALREADY_DECIDED") {
      return NextResponse.json({ error: "Este convite já foi respondido." }, { status: 409 });
    }
    throw error;
  }

  return NextResponse.json({ message: "Convite aceito. Bem-vindo ao estúdio!", studioId: invitation.studioId });
}
