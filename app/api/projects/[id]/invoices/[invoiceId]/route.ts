import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { isAuthError, requireAuth, requireProjectAccess } from "@/app/lib/auth-helpers";
import { z } from "zod";

type Params = { params: Promise<{ id: string; invoiceId: string }> };
const actionSchema = z.object({ action: z.enum(["markPaid", "reopen", "void"]) });

export async function PATCH(request: NextRequest, { params }: Params) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;
  const { id, invoiceId } = await params;
  const access = await requireProjectAccess(id, ctx.studioId);
  if (access instanceof NextResponse) return access;

  const parsed = actionSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  const invoice = await prisma.projectInvoice.findFirst({ where: { id: invoiceId, projectId: id } });
  if (!invoice) return NextResponse.json({ error: "Cobrança não encontrada" }, { status: 404 });

  const data = parsed.data.action === "markPaid"
    ? { status: "PAID" as const, paidAt: new Date() }
    : parsed.data.action === "void"
      ? { status: "VOID" as const, paidAt: null }
      : { status: "PENDING" as const, paidAt: null };
  const updated = await prisma.projectInvoice.update({ where: { id: invoice.id }, data });
  return NextResponse.json({ ...updated, overdue: false });
}
