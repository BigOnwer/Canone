import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { requireAuth, isAuthError } from "@/app/lib/auth-helpers";
import { z } from "zod";
import { requirePlanFeature } from "@/app/lib/billing";

const updateSchema = z.object({
  name: z.string().min(2).optional(),
  category: z.string().min(2).optional(),
  contact: z.string().optional(),
  email: z.string().email().optional().or(z.literal("")),
  phone: z.string().optional(),
  notes: z.string().optional(),
  rating: z.number().min(0).max(5).optional(),
  active: z.boolean().optional(),
});

type Params = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, { params }: Params) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;
  const planAccess = await requirePlanFeature(ctx.studioId, "suppliers");
  if (planAccess) return planAccess;
  const { id } = await params;

  // Verify supplier belongs to studio
  const supplier = await prisma.supplier.findFirst({
    where: { id, studioId: ctx.studioId },
  });
  if (!supplier) return NextResponse.json({ error: "Fornecedor não encontrado" }, { status: 404 });

  const body = await req.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }

  const updated = await prisma.supplier.update({
    where: { id },
    data: { ...parsed.data, email: parsed.data.email || null },
  });

  return NextResponse.json(updated);
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;
  const { id } = await params;

  const supplier = await prisma.supplier.findFirst({
    where: { id, studioId: ctx.studioId },
  });
  if (!supplier) return NextResponse.json({ error: "Fornecedor não encontrado" }, { status: 404 });

  await prisma.supplier.delete({ where: { id } });
  return NextResponse.json({ message: "Fornecedor removido" });
}
