import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { requireAuth, isAuthError, requireProjectAccess } from "@/app/lib/auth-helpers";
import { recalculateProjectSpent, recalculateSupplierRating } from "@/app/lib/profitability";
import { z } from "zod";
import { requirePlanFeature } from "@/app/lib/billing";

const itemSchema = z.object({
  name: z.string().min(1),
  qty: z.number().min(0.01),
  unit: z.string().default("un"),
  unitPrice: z.number().min(0),
});

const createSchema = z.object({
  supplierId: z.string(),
  validUntil: z.string().optional(),
  promisedDeliveryDate: z.string().optional(),
  notes: z.string().optional(),
  items: z.array(itemSchema).min(1),
});

const updateStatusSchema = z.object({
  status: z.enum(["AGUARDANDO", "RECEBIDA", "APROVADA", "REJEITADA"]).optional(),
  promisedDeliveryDate: z.string().optional(),
  actualDeliveryDate: z.string().optional(), // marca entrega real — alimenta taxa de pontualidade
});

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;
  const planAccess = await requirePlanFeature(ctx.studioId, "quotes");
  if (planAccess) return planAccess;
  const { id } = await params;

  const access = await requireProjectAccess(id, ctx.studioId);
  if (access instanceof NextResponse) return access;

  const quotes = await prisma.quote.findMany({
    where: { projectId: id },
    include: {
      supplier: { select: { id: true, name: true, category: true, rating: true } },
      items: true,
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(quotes);
}

export async function POST(req: NextRequest, { params }: Params) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;
  const planAccess = await requirePlanFeature(ctx.studioId, "quotes");
  if (planAccess) return planAccess;
  const { id } = await params;

  const access = await requireProjectAccess(id, ctx.studioId);
  if (access instanceof NextResponse) return access;

  const body = await req.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }

  const { items, validUntil, promisedDeliveryDate, ...data } = parsed.data;

  const total = items.reduce((s, i) => s + i.qty * i.unitPrice, 0);

  const quote = await prisma.quote.create({
    data: {
      projectId: id,
      ...data,
      total,
      validUntil: validUntil ? new Date(validUntil) : null,
      promisedDeliveryDate: promisedDeliveryDate ? new Date(promisedDeliveryDate) : null,
      items: {
        create: items.map(item => ({
          ...item,
          total: item.qty * item.unitPrice,
        })),
      },
    },
    include: { supplier: true, items: true },
  });

  return NextResponse.json(quote, { status: 201 });
}

export async function PATCH(req: NextRequest, { params }: Params) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;
  const planAccess = await requirePlanFeature(ctx.studioId, "quotes");
  if (planAccess) return planAccess;
  const { id } = await params;

  const access = await requireProjectAccess(id, ctx.studioId);
  if (access instanceof NextResponse) return access;

  const body = await req.json();
  const { quoteId, ...rest } = body;
  if (!quoteId) return NextResponse.json({ error: "quoteId obrigatório" }, { status: 400 });

  const parsed = updateStatusSchema.safeParse(rest);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }

  const existing = await prisma.quote.findUnique({
    where: { id: quoteId },
    select: { total: true, status: true, supplierId: true },
  });
  if (!existing) return NextResponse.json({ error: "Cotação não encontrada" }, { status: 404 });

  // Regra de aprovação interna: cotações acima do limite do estúdio só podem
  // ser aprovadas por ADMIN. Estagiário/Arquiteto vê o botão sumir no front,
  // mas a regra real de segurança vive aqui.
  if (parsed.data.status === "APROVADA" && existing.status !== "APROVADA") {
    const studio = await prisma.studio.findUnique({
      where: { id: ctx.studioId },
      select: { approvalThreshold: true },
    });
    if (
      studio?.approvalThreshold != null &&
      existing.total > studio.approvalThreshold &&
      ctx.role !== "ADMIN"
    ) {
      return NextResponse.json(
        {
          error: `Cotações acima de R$ ${studio.approvalThreshold.toLocaleString("pt-BR")} exigem aprovação de um Admin.`,
        },
        { status: 403 }
      );
    }
  }

  const data: Record<string, any> = { ...parsed.data };
  if (data.promisedDeliveryDate) data.promisedDeliveryDate = new Date(data.promisedDeliveryDate);
  if (data.actualDeliveryDate) data.actualDeliveryDate = new Date(data.actualDeliveryDate);
  if (parsed.data.status === "APROVADA") data.approvedById = ctx.userId;

  const quote = await prisma.quote.update({
    where: { id: quoteId },
    data,
    include: { supplier: true, items: true },
  });

  // Mudança de status afeta o custo real do projeto — recalcula Project.spent
  // imediatamente em vez de esperar um job.
  if (parsed.data.status && parsed.data.status !== existing.status) {
    await recalculateProjectSpent(id);
  }

  // Rating do fornecedor é sempre derivado, nunca editado manualmente —
  // recalcula a cada mudança que afeta taxa de aprovação ou pontualidade.
  if (parsed.data.status || parsed.data.actualDeliveryDate) {
    await recalculateSupplierRating(existing.supplierId);
  }

  return NextResponse.json(quote);
}
