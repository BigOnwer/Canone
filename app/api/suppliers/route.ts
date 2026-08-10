import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { requireAuth, isAuthError } from "@/app/lib/auth-helpers";
import { z } from "zod";
import { requirePlanFeature } from "@/app/lib/billing";

const createSchema = z.object({
  name: z.string().min(2),
  category: z.string().min(2),
  contact: z.string().optional(),
  email: z.string().email().optional().or(z.literal("")),
  phone: z.string().optional(),
  notes: z.string().optional(),
});

export async function GET(req: NextRequest) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;
  const planAccess = await requirePlanFeature(ctx.studioId, "suppliers");
  if (planAccess) return planAccess;

  const { searchParams } = new URL(req.url);
  const category = searchParams.get("category");
  const search = searchParams.get("q");
  const activeOnly = searchParams.get("active") !== "false";

  const suppliers = await prisma.supplier.findMany({
    where: {
      studioId: ctx.studioId,
      ...(activeOnly && { active: true }),
      ...(category && { category }),
      ...(search && {
        OR: [
          { name: { contains: search, mode: "insensitive" } },
          { category: { contains: search, mode: "insensitive" } },
        ],
      }),
    },
    include: {
      _count: { select: { quotes: true } },
    },
    orderBy: [{ rating: "desc" }, { name: "asc" }],
  });

  return NextResponse.json(suppliers);
}

export async function POST(req: NextRequest) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;
  const planAccess = await requirePlanFeature(ctx.studioId, "suppliers");
  if (planAccess) return planAccess;

  const body = await req.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }

  const supplier = await prisma.supplier.create({
    data: {
      studioId: ctx.studioId,
      ...parsed.data,
      email: parsed.data.email || null,
    },
  });

  return NextResponse.json(supplier, { status: 201 });
}
