import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { requireAuth, isAuthError, requireProjectAccess } from "@/app/lib/auth-helpers";
import { sendEmail, buildSupplierQuoteEmail } from "@/app/lib/email";
import { requirePlanFeature } from "@/app/lib/billing";

type Params = { params: Promise<{ id: string; requestId: string }> };

/**
 * POST /api/projects/[id]/quote-requests/[requestId]/send
 *
 * Envia email com link único para cada fornecedor da rodada que ainda não
 * respondeu. Pode ser chamado múltiplas vezes com segurança (idempotente):
 * re-envia apenas para quem ainda está AGUARDANDO.
 *
 * Body opcional: { supplierIds: string[] } para enviar somente a fornecedores
 * específicos (útil para reenviar para um que não respondeu).
 */
export async function POST(req: NextRequest, { params }: Params) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;
  const planAccess = await requirePlanFeature(ctx.studioId, "quotes");
  if (planAccess) return planAccess;
  const { id, requestId } = await params;

  const access = await requireProjectAccess(id, ctx.studioId);
  if (access instanceof NextResponse) return access;

  const body = await req.json().catch(() => ({}));
  const filterSupplierIds: string[] | undefined = body?.supplierIds;

  // Carrega a solicitação com tudo que o email precisa
  const request = await prisma.quoteRequest.findFirst({
    where: { id: requestId, projectId: id },
    include: {
      items: true,
      project: { select: { name: true, clientName: true } },
      quotes: {
        include: {
          supplier: { select: { id: true, name: true, email: true } },
        },
      },
    },
  }) as any;

  if (!request) {
    return NextResponse.json({ error: "Solicitação não encontrada" }, { status: 404 });
  }

  const studio = await prisma.studio.findUnique({
    where: { id: ctx.studioId },
    select: { name: true },
  });

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

  const results: { supplierId: string; supplierName: string; email: string | null; sent: boolean; reason?: string }[] = [];

  for (const quote of request.quotes as any[]) {
    const supplier = quote.supplier;

    // Filtro opcional: só envia para os IDs selecionados
    if (filterSupplierIds && !filterSupplierIds.includes(supplier.id)) continue;

    // Só re-envia para quem ainda não respondeu
    if (quote.status !== "AGUARDANDO") {
      results.push({ supplierId: supplier.id, supplierName: supplier.name, email: supplier.email, sent: false, reason: "Já respondeu" });
      continue;
    }

    if (!supplier.email) {
      results.push({ supplierId: supplier.id, supplierName: supplier.name, email: null, sent: false, reason: "Sem email cadastrado" });
      continue;
    }

    // Gera token se ainda não tiver (cotações criadas antes desta feature)
    let token = quote.supplierToken;
    if (!token) {
      const updated = await prisma.quote.update({
        where: { id: quote.id },
        data: {},
        select: { supplierToken: true },
      });
      token = (updated as any).supplierToken;
    }

    const portalUrl = `${appUrl}/cotacao/${token}`;

    const { subject, html, text } = buildSupplierQuoteEmail({
      supplierName: supplier.name,
      studioName: studio?.name ?? "Escritório",
      projectName: request.project.name,
      requestTitle: request.title,
      deadline: request.deadline,
      items: request.items.map((i: any) => ({ name: i.name, qty: i.qty, unit: i.unit })),
      portalUrl,
    });

    const sent = await sendEmail({ to: supplier.email, subject, html, text });

    results.push({ supplierId: supplier.id, supplierName: supplier.name, email: supplier.email, sent, reason: sent ? undefined : "Falha no envio" });
  }

  const sentCount = results.filter(r => r.sent).length;
  const skippedCount = results.filter(r => !r.sent).length;

  return NextResponse.json({
    message: `${sentCount} email${sentCount !== 1 ? "s" : ""} enviado${sentCount !== 1 ? "s" : ""}${skippedCount > 0 ? `, ${skippedCount} ignorado${skippedCount !== 1 ? "s" : ""}` : ""}.`,
    results,
  });
}

/**
 * GET — retorna status de envio de cada fornecedor na rodada
 * (se tem email, se já respondeu, link de acesso)
 */
export async function GET(_req: NextRequest, { params }: Params) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;
  const planAccess = await requirePlanFeature(ctx.studioId, "quotes");
  if (planAccess) return planAccess;
  const { id, requestId } = await params;

  const access = await requireProjectAccess(id, ctx.studioId);
  if (access instanceof NextResponse) return access;

  const request = await prisma.quoteRequest.findFirst({
    where: { id: requestId, projectId: id },
    include: {
      quotes: {
        select: {
          id: true,
          status: true,
          supplierToken: true,
          supplierViewedAt: true,
          total: true,
          supplier: {
            select: { id: true, name: true, email: true },
          },
        },
      }
    },
  }) as any;

  if (!request) return NextResponse.json({ error: "Não encontrado" }, { status: 404 });

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

  const statuses = (request.quotes as any[]).map((q: any) => ({
    quoteId: q.id,
    supplierId: q.supplier.id,
    supplierName: q.supplier.name,
    supplierEmail: q.supplier.email,
    hasEmail: !!q.supplier.email,
    status: q.status,
    viewedAt: q.supplierViewedAt,
    total: q.total,
    portalUrl: q.supplierToken ? `${appUrl}/cotacao/${q.supplierToken}` : null,
  }));

  return NextResponse.json({ statuses });
}
