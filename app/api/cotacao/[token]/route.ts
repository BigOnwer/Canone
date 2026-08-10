import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { fromCents, quoteTotals, type QuotePricingMode } from "@/app/lib/quote-pricing";
import { buildQuoteResponseEmail, sendEmail } from "@/app/lib/email";
import { notifyProjectStudio } from "@/app/lib/notifications";
import { requirePlanFeature } from "@/app/lib/billing";
import { z } from "zod";

type Params = { params: Promise<{ token: string }> };

async function resolveToken(token: string) {
  return prisma.quote.findUnique({
    where: { supplierToken: token },
    include: {
      supplier: { select: { id: true, name: true, email: true } },
      project: { select: { id: true, name: true, clientName: true, studioId: true } },
      quoteRequest: {
        select: { id: true, title: true, deadline: true, items: true },
      },
      items: true,
    },
  });
}

async function notifyStudioAboutQuoteResponse(input: {
  projectId: string;
  supplierName: string;
  projectName: string;
  requestTitle: string;
  totalCents: number;
}) {
  try {
    const studio = await prisma.studio.findFirst({
      where: { projects: { some: { id: input.projectId } } },
      select: {
        name: true,
        members: { select: { user: { select: { name: true, email: true } } } },
      },
    });
    if (!studio) return;

    await notifyProjectStudio({
      projectId: input.projectId,
      type: "QUOTE_RECEIVED",
      title: "Nova cotação recebida",
      body: `${input.supplierName} respondeu ${input.requestTitle} para ${input.projectName}.`,
      data: { page: "cotacoes" },
    });

    const recipients = [...new Map(studio.members.map((member) => [member.user.email, member.user.name])).entries()];
    await Promise.all(recipients.map(async ([email, name]) => {
      const message = buildQuoteResponseEmail({
        recipientName: name,
        supplierName: input.supplierName,
        studioName: studio.name,
        projectName: input.projectName,
        requestTitle: input.requestTitle,
        totalCents: input.totalCents,
      });
      await sendEmail({ to: email, ...message });
    }));
  } catch (error) {
    // A resposta do fornecedor nÃ£o deve falhar caso uma notificaÃ§Ã£o externa falhe.
    console.error("[cotacao] Falha ao notificar o escritÃ³rio:", error);
  }
}

/** GET — fornecedor carrega os dados da cotação pelo token */
export async function GET(_req: NextRequest, { params }: Params) {
  const { token } = await params;
  const quote = await resolveToken(token);

  if (!quote) {
    return NextResponse.json({ error: "Link inválido ou expirado" }, { status: 404 });
  }

  const planAccess = await requirePlanFeature(quote.project.studioId, "quotes");
  if (planAccess) return planAccess;

  // Marca visualização (primeira vez)
  if (!quote.supplierViewedAt) {
    await prisma.quote.update({
      where: { id: quote.id },
      data: { supplierViewedAt: new Date() },
    });
  }

  const studio = await prisma.studio.findFirst({
    where: { projects: { some: { id: quote.projectId } } },
    select: { name: true, logoUrl: true },
  });

  return NextResponse.json({
    quoteId: quote.id,
    status: quote.status,
    supplier: quote.supplier,
    project: {
      id: quote.project.id,
      name: quote.project.name,
      clientName: quote.project.clientName,
    },
    studio,
    request: quote.quoteRequest
      ? {
          id: quote.quoteRequest.id,
          title: quote.quoteRequest.title,
          deadline: quote.quoteRequest.deadline,
          items: quote.quoteRequest.items,
        }
      : null,
    existingItems: quote.items, // itens já preenchidos (para edição)
    notes: quote.notes,
    promisedDeliveryDate: quote.promisedDeliveryDate,
    total: quote.total,
    currency: quote.currency ?? "BRL",
    subtotalCents: quote.subtotalCents || Math.round(quote.total * 100),
    freightCents: quote.freightCents ?? 0,
    installationCents: quote.installationCents ?? 0,
    discountCents: quote.discountCents ?? 0,
    taxCents: quote.taxCents ?? 0,
    totalCents: quote.totalCents || Math.round(quote.total * 100),
    alreadyAnswered: quote.status === "RECEBIDA" || quote.status === "APROVADA" || quote.status === "REJEITADA",
    closed: quote.status === "APROVADA" || quote.status === "REJEITADA",
  });
}

/** POST — fornecedor envia a resposta */
const responseSchema = z.object({
  items: z.array(z.object({
    id: z.string().optional(),
    name: z.string().min(1),
    qty: z.number().min(0.01),
    unit: z.string().default("un"),
    unitPriceCents: z.number().int().min(0),
    pricingMode: z.enum(["UNIT", "FIXED"]).default("UNIT"),
  })).min(1),
  promisedDeliveryDate: z.string().optional(),
  validityDays: z.number().int().min(1).max(365).default(30),
  freightCents: z.number().int().min(0).default(0),
  installationCents: z.number().int().min(0).default(0),
  discountCents: z.number().int().min(0).default(0),
  taxCents: z.number().int().min(0).default(0),
  notes: z.string().optional(),
});

export async function POST(req: NextRequest, { params }: Params) {
  const { token } = await params;
  const quote = await resolveToken(token);

  if (!quote) {
    return NextResponse.json({ error: "Link inválido ou expirado" }, { status: 404 });
  }

  const planAccess = await requirePlanFeature(quote.project.studioId, "quotes");
  if (planAccess) return planAccess;

  if (quote.status === "APROVADA" || quote.status === "REJEITADA") {
    return NextResponse.json({ error: "Esta cotação já foi encerrada e não pode ser alterada." }, { status: 400 });
  }

  const body = await req.json();
  const parsed = responseSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }

  const { items, promisedDeliveryDate, notes, validityDays, ...adjustments } = parsed.data;
  let totals;
  try {
    totals = quoteTotals(items as Array<{ qty: number; unitPriceCents: number; pricingMode: QuotePricingMode }>, adjustments);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Valores inválidos." }, { status: 400 });
  }

  // Deleta itens antigos e recria (suporta edição da resposta)
  const updated = await prisma.quote.update({
    where: { id: quote.id },
    data: {
      total: fromCents(totals.totalCents),
      currency: "BRL",
      ...totals,
      status: "RECEBIDA",
      promisedDeliveryDate: promisedDeliveryDate ? new Date(promisedDeliveryDate) : null,
      validUntil: new Date(Date.now() + validityDays * 86_400_000),
      notes,
      items: {
        deleteMany: {},
        create: items.map(i => ({
          name: i.name, qty: i.qty, unit: i.unit,
          pricingMode: i.pricingMode,
          unitPriceCents: i.unitPriceCents,
          totalCents: Math.round(i.pricingMode === "FIXED" ? i.unitPriceCents : i.qty * i.unitPriceCents),
          unitPrice: fromCents(i.unitPriceCents),
          total: fromCents(Math.round(i.pricingMode === "FIXED" ? i.unitPriceCents : i.qty * i.unitPriceCents)),
        })),
      },
    },
    include: { items: true },
  });

  await notifyStudioAboutQuoteResponse({
    projectId: quote.projectId,
    supplierName: quote.supplier.name,
    projectName: quote.project.name,
    requestTitle: quote.quoteRequest?.title ?? "CotaÃ§Ã£o",
    totalCents: totals.totalCents,
  });

  return NextResponse.json({
    message: "Proposta enviada com sucesso! O escritório será notificado.",
    quoteId: updated.id,
    total: fromCents(totals.totalCents),
    totalCents: totals.totalCents,
  });
}
