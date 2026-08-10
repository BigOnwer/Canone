import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { isAuthError, requireAuth, requireProjectAccess } from "@/app/lib/auth-helpers";
import { z } from "zod";

type Params = { params: Promise<{ id: string }> };

const createSchema = z.object({
  description: z.string().trim().min(3).max(180),
  amountCents: z.number().int().positive().max(1_000_000_000),
  dueDate: z.string().date(),
  notes: z.string().trim().max(2_000).optional(),
  paymentInstructions: z.string().trim().max(4_000).optional(),
});

export async function GET(_request: NextRequest, { params }: Params) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;
  const { id } = await params;
  const access = await requireProjectAccess(id, ctx.studioId);
  if (access instanceof NextResponse) return access;

  const invoices = await prisma.projectInvoice.findMany({
    where: { projectId: id },
    include: { reminders: { select: { type: true, sentAt: true }, orderBy: { sentAt: "desc" } } },
    orderBy: { dueDate: "asc" },
  });
  const now = new Date();
  return NextResponse.json(invoices.map((invoice) => ({ ...invoice, overdue: invoice.status === "PENDING" && invoice.dueDate < now })));
}

export async function POST(request: NextRequest, { params }: Params) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;
  const { id } = await params;
  const access = await requireProjectAccess(id, ctx.studioId);
  if (access instanceof NextResponse) return access;

  const parsed = createSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });

  const invoice = await prisma.projectInvoice.create({
    data: { projectId: id, ...parsed.data, dueDate: new Date(`${parsed.data.dueDate}T12:00:00`) },
  });
  return NextResponse.json({ ...invoice, overdue: false }, { status: 201 });
}
