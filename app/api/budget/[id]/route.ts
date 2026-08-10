import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { requireAuth, isAuthError } from "@/app/lib/auth-helpers";
import { z } from "zod";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;
  const { id } = await params;

  const proposal = await prisma.budgetProposal.findFirst({
    where: { id, studioId: ctx.studioId },
    include: {
      items: true,
      project: { select: { id: true, name: true, clientName: true, clientEmail: true } },
    },
  });
  if (!proposal) return NextResponse.json({ error: "Proposta não encontrada" }, { status: 404 });
  return NextResponse.json(proposal);
}

export async function PATCH(req: NextRequest, { params }: Params) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;
  const { id } = await params;

  const proposal = await prisma.budgetProposal.findFirst({ where: { id, studioId: ctx.studioId } });
  if (!proposal) return NextResponse.json({ error: "Proposta não encontrada" }, { status: 404 });

  const body = await req.json();
  const { status } = z.object({ status: z.enum(["draft","sent","accepted","rejected"]) }).parse(body);

  const updated = await prisma.budgetProposal.update({
    where: { id },
    data: {
      status,
      ...(status === "sent" && !proposal.sentAt ? { sentAt: new Date() } : {}),
    },
    include: { items: true },
  });

  return NextResponse.json(updated);
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;
  const { id } = await params;

  await prisma.budgetProposal.deleteMany({ where: { id, studioId: ctx.studioId } });
  return NextResponse.json({ message: "Proposta removida" });
}
