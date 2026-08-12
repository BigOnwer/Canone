import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { requireAuth, isAuthError, requireProjectAccess } from "@/app/lib/auth-helpers";
import { getProjectAccessPolicy } from "@/app/lib/billing";
import { calculateBudgetMargin } from "@/app/lib/profitability";
import { z } from "zod";

const itemSchema = z.object({
  category: z.string(),
  description: z.string(),
  unit: z.string().default("h"),
  qty: z.number().min(0),
  unitPrice: z.number().min(0),
});

const createSchema = z.object({
  projectId: z.string(),
  title: z.string().min(2),
  area: z.number().optional(),
  hourlyRate: z.number().min(0).default(0),
  areaRate: z.number().min(0).default(0),
  discount: z.number().min(0).max(100).default(0),
  indirectCostPct: z.number().min(0).max(100).default(0),
  taxPct: z.number().min(0).max(100).default(0),
  riskReservePct: z.number().min(0).max(100).default(0),
  estimatedCost: z.number().min(0).default(0), // custo interno previsto, para o simulador de margem
  validDays: z.number().default(30),
  notes: z.string().optional(),
  aiGenerated: z.boolean().default(false),
  tier: z.enum(["economica", "intermediaria", "premium"]).optional(),
  proposalGroupId: z.string().optional(),
  items: z.array(itemSchema).default([]),
});

export async function GET(req: NextRequest) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;

  const { searchParams } = new URL(req.url);
  const projectId = searchParams.get("projectId");
  const proposalGroupId = searchParams.get("proposalGroupId");

  if (projectId) {
    const access = await requireProjectAccess(projectId, ctx.studioId);
    if (access instanceof NextResponse) return access;
  }

  const projectAccess = await getProjectAccessPolicy(ctx.studioId);
  const accessibleProjectFilter = projectAccess.paymentPaused && !projectId
    ? {
        project: {
          OR: [
            { isPriority: true },
            { status: { in: ["ENTREGUE" as const, "CANCELADO" as const] } },
          ],
        },
      }
    : {};

  const proposals = await prisma.budgetProposal.findMany({
    where: {
      studioId: ctx.studioId,
      ...(projectId ? { projectId } : {}),
      ...(proposalGroupId ? { proposalGroupId } : {}),
      ...accessibleProjectFilter,
    },
    include: {
      items: true,
      project: { select: { id: true, name: true, clientName: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(proposals);
}

export async function POST(req: NextRequest) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;

  const body = await req.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }

  const { items, discount, indirectCostPct, taxPct, riskReservePct, estimatedCost, ...data } = parsed.data;

  const access = await requireProjectAccess(data.projectId, ctx.studioId);
  if (access instanceof NextResponse) return access;

  // Verify project belongs to studio
  const project = await prisma.project.findFirst({
    where: { id: data.projectId, studioId: ctx.studioId },
  });
  if (!project) return NextResponse.json({ error: "Projeto não encontrado" }, { status: 404 });

  const subtotal = items.reduce((s, i) => s + i.qty * i.unitPrice, 0);
  const totalHours = items.filter(i => i.unit === "h").reduce((s, i) => s + i.qty, 0);

  // Cadeia de cálculo completa: desconto → custos indiretos → impostos →
  // reserva de risco → margem prevista (depende de estimatedCost, que por
  // ora é informado manualmente; quando 1.1/4.3 estiverem ligados, pode ser
  // derivado de totalHours × custo médio da equipe).
  const { total, profit, marginPct } = calculateBudgetMargin({
    subtotal,
    discountPct: discount,
    indirectCostPct,
    taxPct,
    riskReservePct,
    estimatedCost,
  });

  const proposal = await prisma.budgetProposal.create({
    data: {
      ...data,
      studioId: ctx.studioId,
      subtotal,
      discount,
      indirectCostPct,
      taxPct,
      riskReservePct,
      estimatedCost,
      total,
      totalHours,
      items: {
        create: items.map(i => ({ ...i, total: i.qty * i.unitPrice })),
      },
    },
    include: { items: true, project: { select: { id: true, name: true, clientName: true } } },
  });

  return NextResponse.json({ ...proposal, profit, marginPct }, { status: 201 });
}
