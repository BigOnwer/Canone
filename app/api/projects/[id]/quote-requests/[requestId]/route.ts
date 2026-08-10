import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { requireAuth, isAuthError, requireProjectAccess } from "@/app/lib/auth-helpers";
import { recalculateProjectSpent, recalculateSupplierRating } from "@/app/lib/profitability";
import { fromCents, quoteTotals, toCents, type QuotePricingMode } from "@/app/lib/quote-pricing";
import { z } from "zod";
import { requirePlanFeature } from "@/app/lib/billing";

type Params = { params: Promise<{ id: string; requestId: string }> };

async function getRequest(requestId: string, projectId: string) {
  return prisma.quoteRequest.findFirst({
    where: { id: requestId, projectId },
    include: { items: true, quotes: { include: { supplier: { select: { id:true, name:true, category:true, rating:true } }, items: true } } },
  });
}

export async function GET(_req: NextRequest, { params }: Params) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;
  const planAccess = await requirePlanFeature(ctx.studioId, "quotes");
  if (planAccess) return planAccess;
  const { id, requestId } = await params;
  const access = await requireProjectAccess(id, ctx.studioId);
  if (access instanceof NextResponse) return access;

  const request = await getRequest(requestId, id);
  if (!request) return NextResponse.json({ error: "Solicitação não encontrada" }, { status: 404 });

  const answered = (request.quotes as any[]).filter((q: any) => q.total > 0);
  let bestPriceId: string | null = null;
  let bestDeadlineId: string | null = null;
  let bestValueId: string | null = null;

  if (answered.length > 0) {
    bestPriceId = answered.reduce((a: any, b: any) => a.total <= b.total ? a : b).id;

    const withDeadline = answered.filter((q: any) => q.promisedDeliveryDate);
    if (withDeadline.length > 0) {
      bestDeadlineId = withDeadline.reduce((a: any, b: any) =>
        new Date(a.promisedDeliveryDate) <= new Date(b.promisedDeliveryDate) ? a : b
      ).id;
    }

    const minTotal = Math.min(...answered.map((q: any) => q.total));
    const maxTotal = Math.max(...answered.map((q: any) => q.total));
    const dls = answered.filter((q: any) => q.promisedDeliveryDate).map((q: any) => new Date(q.promisedDeliveryDate).getTime());
    const minDl = dls.length ? Math.min(...dls) : null;
    const maxDl = dls.length ? Math.max(...dls) : null;

    const scored = answered.map((q: any) => {
      const priceScore = maxTotal > minTotal ? 1 - (q.total - minTotal) / (maxTotal - minTotal) : 1;
      const deadlineScore = q.promisedDeliveryDate && minDl !== null && maxDl !== null && maxDl > minDl
        ? 1 - (new Date(q.promisedDeliveryDate).getTime() - minDl) / (maxDl - minDl) : 0.5;
      const ratingScore = (q.supplier?.rating ?? 0) / 5;
      return { id: q.id, score: priceScore * 0.5 + deadlineScore * 0.3 + ratingScore * 0.2 };
    });
    bestValueId = scored.reduce((a: any, b: any) => a.score >= b.score ? a : b).id;
  }

  return NextResponse.json({
    ...request,
    comparison: { bestPriceId, bestDeadlineId, bestValueId, answeredCount: answered.length, totalSuppliers: request.quotes.length },
  });
}

export async function PATCH(req: NextRequest, { params }: Params) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;
  const planAccess = await requirePlanFeature(ctx.studioId, "quotes");
  if (planAccess) return planAccess;
  const { id, requestId } = await params;
  const access = await requireProjectAccess(id, ctx.studioId);
  if (access instanceof NextResponse) return access;

  const body = await req.json();

  if (body.action === "answer") {
    const parsed = z.object({
      action: z.literal("answer"),
      quoteId: z.string(),
      items: z.array(z.object({
        id: z.string().optional(),
        name: z.string(),
        qty: z.number().positive(),
        unit: z.string(),
        unitPrice: z.number().min(0).optional(),
        unitPriceCents: z.number().int().min(0).optional(),
        pricingMode: z.enum(["UNIT", "FIXED"]).default("UNIT"),
      })).min(1),
      promisedDeliveryDate: z.string().optional(),
      validityDays: z.number().int().min(1).max(365).optional(),
      freightCents: z.number().int().min(0).default(0),
      installationCents: z.number().int().min(0).default(0),
      discountCents: z.number().int().min(0).default(0),
      taxCents: z.number().int().min(0).default(0),
      notes: z.string().optional(),
    }).safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });

    const { quoteId, items, promisedDeliveryDate, validityDays, notes, ...adjustments } = parsed.data;
    const quote = await prisma.quote.findFirst({ where: { id: quoteId, quoteRequestId: requestId } });
    if (!quote) return NextResponse.json({ error: "Cota\u00e7\u00e3o n\u00e3o encontrada" }, { status: 404 });
    const normalizedItems = items.map((item) => ({
      ...item,
      unitPriceCents: item.unitPriceCents ?? toCents(item.unitPrice ?? 0),
    }));
    let totals;
    try {
      totals = quoteTotals(normalizedItems as Array<{ qty: number; unitPriceCents: number; pricingMode: QuotePricingMode }>, adjustments);
    } catch (error) {
      return NextResponse.json({ error: error instanceof Error ? error.message : "Valores inv\u00e1lidos." }, { status: 400 });
    }

    const updated = await prisma.quote.update({
      where: { id: quoteId },
      data: {
        total: fromCents(totals.totalCents),
        currency: "BRL",
        ...totals,
        status: "RECEBIDA",
        promisedDeliveryDate: promisedDeliveryDate ? new Date(promisedDeliveryDate) : null,
        validUntil: validityDays ? new Date(Date.now() + validityDays * 86_400_000) : undefined,
        notes,
        items: {
          deleteMany: {},
          create: normalizedItems.map((item) => {
            const totalCents = item.pricingMode === "FIXED"
              ? item.unitPriceCents
              : Math.round(item.qty * item.unitPriceCents);
            return {
              name: item.name,
              qty: item.qty,
              unit: item.unit,
              pricingMode: item.pricingMode,
              unitPriceCents: item.unitPriceCents,
              totalCents,
              unitPrice: fromCents(item.unitPriceCents),
              total: fromCents(totalCents),
            };
          }),
        },
      },
      include: { supplier: true, items: true },
    });
    return NextResponse.json(updated);
  }

  if (body.action === "approve") {
    const parsed = z.object({ action: z.literal("approve"), quoteId: z.string() }).safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });

    const winningQuote = await prisma.quote.findFirst({ where: { id: parsed.data.quoteId, quoteRequestId: requestId } });
    if (!winningQuote) return NextResponse.json({ error: "Cotação não encontrada" }, { status: 404 });

    const studio = await prisma.studio.findUnique({ where: { id: ctx.studioId }, select: { approvalThreshold: true } });
    if (studio?.approvalThreshold != null && (winningQuote as any).total > studio.approvalThreshold && ctx.role !== "ADMIN") {
      return NextResponse.json({ error: `Valor acima do limite de aprovação. Solicite aprovação de um Admin.` }, { status: 403 });
    }

    await prisma.$transaction(async (tx: any) => {
      await tx.quote.update({ where: { id: winningQuote.id }, data: { status: "APROVADA", approvedById: ctx.userId } });
      await tx.quote.updateMany({ where: { quoteRequestId: requestId, id: { not: winningQuote.id } }, data: { status: "REJEITADA" } });
      await tx.quoteRequest.update({ where: { id: requestId }, data: { status: "CLOSED" } });
    });

    await recalculateProjectSpent(id);
    await recalculateSupplierRating((winningQuote as any).supplierId);

    const rejected = await prisma.quote.findMany({ where: { quoteRequestId: requestId, status: "REJEITADA" }, select: { supplierId: true } });
    await Promise.all((rejected as any[]).map((q: any) => recalculateSupplierRating(q.supplierId)));

    return NextResponse.json(await getRequest(requestId, id));
  }

  return NextResponse.json({ error: "action inválida" }, { status: 400 });
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;
  const { id, requestId } = await params;
  const access = await requireProjectAccess(id, ctx.studioId);
  if (access instanceof NextResponse) return access;
  await prisma.quoteRequest.deleteMany({ where: { id: requestId, projectId: id } });
  return NextResponse.json({ message: "Removida" });
}
