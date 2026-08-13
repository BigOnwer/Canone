import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { requireAuth, isAuthError, requireProjectAccess } from "@/app/lib/auth-helpers";
import { calculateBudgetMargin } from "@/app/lib/profitability";
import { z } from "zod";

type Params = { params: Promise<{ id: string }> };

const statusSchema = z.object({ status: z.enum(["draft","sent","accepted","rejected"]) });

const editSchema = z.object({
  projectId: z.string(),
  title: z.string().min(2),
  area: z.number().nullable().optional(),
  hourlyRate: z.number().min(0).default(0),
  discount: z.number().min(0).max(100).default(0),
  indirectCostPct: z.number().min(0).max(100).default(0),
  taxPct: z.number().min(0).max(100).default(0),
  riskReservePct: z.number().min(0).max(100).default(0),
  estimatedCost: z.number().min(0).default(0),
  validDays: z.number().int().min(1).default(30),
  notes: z.string().optional(),
  aiGenerated: z.boolean().default(false),
  items: z.array(z.object({
    category: z.string(),
    description: z.string(),
    unit: z.string().default("h"),
    qty: z.number().min(0),
    unitPrice: z.number().min(0),
  })).min(1),
});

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
  if (body && typeof body === "object" && "items" in body) {
    const parsed = editSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
    }

    const data = parsed.data;
    const access = await requireProjectAccess(data.projectId, ctx.studioId);
    if (access instanceof NextResponse) return access;

    const subtotal = data.items.reduce((sum, item) => sum + item.qty * item.unitPrice, 0);
    const totalHours = data.items
      .filter((item) => item.unit === "h")
      .reduce((sum, item) => sum + item.qty, 0);
    const { total } = calculateBudgetMargin({
      subtotal,
      discountPct: data.discount,
      indirectCostPct: data.indirectCostPct,
      taxPct: data.taxPct,
      riskReservePct: data.riskReservePct,
      estimatedCost: data.estimatedCost,
    });

    const updated = await prisma.budgetProposal.update({
      where: { id },
      data: {
        projectId: data.projectId,
        title: data.title,
        area: data.area ?? null,
        hourlyRate: data.hourlyRate,
        subtotal,
        discount: data.discount,
        indirectCostPct: data.indirectCostPct,
        taxPct: data.taxPct,
        riskReservePct: data.riskReservePct,
        estimatedCost: data.estimatedCost,
        total,
        totalHours,
        validDays: data.validDays,
        notes: data.notes,
        aiGenerated: data.aiGenerated,
        items: {
          deleteMany: {},
          create: data.items.map((item) => ({
            ...item,
            total: item.qty * item.unitPrice,
          })),
        },
      },
      include: {
        items: true,
        project: { select: { id: true, name: true, clientName: true } },
      },
    });

    return NextResponse.json(updated);
  }

  const parsedStatus = statusSchema.safeParse(body);
  if (!parsedStatus.success) {
    return NextResponse.json({ error: parsedStatus.error.issues[0].message }, { status: 400 });
  }
  const { status } = parsedStatus.data;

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
