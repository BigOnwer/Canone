import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/app/lib/prisma";
import { requireAuth, isAuthError, requireAdmin } from "@/app/lib/auth-helpers";
import { buildStudioInvitationEmail, sendEmail } from "@/app/lib/email";
import { checkPlanLimit } from "@/app/lib/billing";

const inviteSchema = z.object({
  email: z.string().email(),
  role: z.enum(["ADMIN", "ARQUITETO", "DESIGNER", "ESTAGIARIO"]).default("ARQUITETO"),
  hourlyCost: z.number().min(0).default(0),
  billableRate: z.number().min(0).default(0),
});

const updateRoleSchema = z.object({
  memberId: z.string(),
  role: z.enum(["ADMIN", "ARQUITETO", "DESIGNER", "ESTAGIARIO"]).optional(),
  hourlyCost: z.number().min(0).optional(),
  billableRate: z.number().min(0).optional(),
  weeklyCapacityHours: z.number().min(0).max(168).optional(),
});

export async function GET() {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;

  const members = await prisma.studioMember.findMany({
    where: { studioId: ctx.studioId },
    include: {
      user: { select: { id: true, name: true, email: true, image: true, createdAt: true } },
    },
  });

  return NextResponse.json(members);
}

export async function POST(request: NextRequest) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;

  const adminCheck = requireAdmin(ctx);
  if (adminCheck) return adminCheck;

  const parsed = inviteSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }

  const email = parsed.data.email.trim().toLowerCase();
  const user = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  const existingMembership = user
    ? await prisma.studioMember.findUnique({ where: { userId: user.id }, select: { id: true } })
    : null;

  if (existingMembership) {
    return NextResponse.json({ error: "Usuário já é membro de um estúdio." }, { status: 409 });
  }

  const memberLimit = await checkPlanLimit(ctx.studioId, "members");
  if (!memberLimit.allowed) {
    return NextResponse.json(
      {
        error: `O plano ${memberLimit.plan} permite ${memberLimit.limit} usuário(s) no estúdio. Faça upgrade para convidar mais pessoas.`,
        code: "PLAN_LIMIT_EXCEEDED",
        upgrade: true,
        resource: "members",
        current: memberLimit.current,
        limit: memberLimit.limit,
      },
      { status: 403 },
    );
  }

  const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
  const invitation = await prisma.studioInvitation.upsert({
    where: { studioId_email: { studioId: ctx.studioId, email } },
    update: {
      invitedById: ctx.userId,
      role: parsed.data.role,
      hourlyCost: parsed.data.hourlyCost,
      billableRate: parsed.data.billableRate,
      status: "PENDING",
      expiresAt,
      acceptedAt: null,
    },
    create: {
      studioId: ctx.studioId,
      invitedById: ctx.userId,
      email,
      role: parsed.data.role,
      hourlyCost: parsed.data.hourlyCost,
      billableRate: parsed.data.billableRate,
      expiresAt,
    },
    include: {
      studio: { select: { name: true } },
      invitedBy: { select: { name: true } },
    },
  });

  const roleLabels = {
    ADMIN: "Administrador",
    ARQUITETO: "Arquiteto",
    DESIGNER: "Designer",
    ESTAGIARIO: "Estagiário",
  } as const;

  await sendEmail({
    to: email,
    ...buildStudioInvitationEmail({
      studioName: invitation.studio.name,
      inviterName: invitation.invitedBy.name ?? "Um administrador",
      role: roleLabels[invitation.role as keyof typeof roleLabels] ?? invitation.role,
      dashboardUrl: `${request.nextUrl.origin}/dashboard`,
      expiresAt,
    }),
    idempotencyKey: `studio-invitation-${invitation.id}-${invitation.updatedAt.getTime()}`,
  });

  return NextResponse.json(
    { invitation, message: "Convite enviado. O acesso será liberado quando o usuário aceitar." },
    { status: 201 },
  );
}

export async function PATCH(request: NextRequest) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;

  const adminCheck = requireAdmin(ctx);
  if (adminCheck) return adminCheck;

  const parsed = updateRoleSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }

  const { memberId, ...data } = parsed.data;
  const member = await prisma.studioMember.findFirst({
    where: { id: memberId, studioId: ctx.studioId },
    select: { id: true, role: true },
  });
  if (!member) return NextResponse.json({ error: "Membro não encontrado." }, { status: 404 });

  if (member.role === "ADMIN" && data.role && data.role !== "ADMIN") {
    const adminCount = await prisma.studioMember.count({
      where: { studioId: ctx.studioId, role: "ADMIN" },
    });
    if (adminCount <= 1) {
      return NextResponse.json(
        { error: "O estúdio precisa manter pelo menos um administrador." },
        { status: 409 },
      );
    }
  }

  const updated = await prisma.studioMember.update({
    where: { id: memberId },
    data,
    include: { user: { select: { id: true, name: true, email: true } } },
  });

  return NextResponse.json(updated);
}

export async function DELETE(request: NextRequest) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;

  const adminCheck = requireAdmin(ctx);
  if (adminCheck) return adminCheck;

  const memberId = request.nextUrl.searchParams.get("memberId");
  if (!memberId) return NextResponse.json({ error: "memberId obrigatório" }, { status: 400 });

  const member = await prisma.studioMember.findFirst({
    where: { id: memberId, studioId: ctx.studioId },
    select: { id: true, userId: true },
  });
  if (!member) return NextResponse.json({ error: "Membro não encontrado." }, { status: 404 });
  if (member.userId === ctx.userId) {
    return NextResponse.json({ error: "Você não pode remover a si mesmo." }, { status: 400 });
  }

  await prisma.studioMember.delete({ where: { id: memberId } });
  return NextResponse.json({ message: "Membro removido" });
}
