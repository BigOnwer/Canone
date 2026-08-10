import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { requireAuth, isAuthError, requireProjectAccess } from "@/app/lib/auth-helpers";
import { z } from "zod";
import { requirePlanFeature } from "@/app/lib/billing";

const createSchema = z.object({
  title: z.string().min(2),
  deadline: z.string().optional(),
  items: z.array(z.object({ name: z.string().min(1), qty: z.number().min(0.01), unit: z.string().default("un") })).min(1),
  supplierIds: z.array(z.string()).min(1),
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

  const requests = await prisma.quoteRequest.findMany({
    where: { projectId: id },
    include: { items: true, quotes: { include: { supplier: { select: { id:true, name:true, category:true, rating:true } }, items: true } } },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json(requests);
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
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });

  const { items, supplierIds, deadline, title } = parsed.data;

  const validSuppliers = await prisma.supplier.findMany({
    where: { id: { in: supplierIds }, studioId: ctx.studioId },
    select: { id: true },
  });
  if (validSuppliers.length !== supplierIds.length) {
    return NextResponse.json({ error: "Um ou mais fornecedores inválidos" }, { status: 400 });
  }

  const quoteRequest = await prisma.quoteRequest.create({
    data: {
      projectId: id, studioId: ctx.studioId, title,
      deadline: deadline ? new Date(deadline) : null,
      items: { create: items },
      quotes: {
        create: (validSuppliers as any[]).map((s: any) => ({
          projectId: id, supplierId: s.id, status: "AGUARDANDO",
          items: {
            create: items.map((item) => ({
              ...item,
              pricingMode: "UNIT",
              unitPriceCents: 0,
              totalCents: 0,
              unitPrice: 0,
              total: 0,
            })),
          },
        })),
      },
    },
    include: { items: true, quotes: { include: { supplier: { select: { id:true, name:true, category:true, rating:true } }, items: true } } },
  });

  return NextResponse.json(quoteRequest, { status: 201 });
}
