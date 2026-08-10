import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { requireAuth, isAuthError, requireAdmin } from "@/app/lib/auth-helpers";
import { z } from "zod";

const updateSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  logoUrl: z.string().url().optional().or(z.literal("")),
  approvalThreshold: z.number().min(0).max(999_999_999).nullable().optional(),
});

export async function GET() {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;

  const studio = await prisma.studio.findUnique({
    where: { id: ctx.studioId },
    include: {
      members: {
        include: {
          user: { select: { id: true, name: true, email: true, image: true, role: true } },
        },
      },
    },
  });

  if (!studio) return NextResponse.json({ error: "Estúdio não encontrado" }, { status: 404 });
  return NextResponse.json(studio);
}

export async function PATCH(req: NextRequest) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;

  const adminCheck = requireAdmin(ctx);
  if (adminCheck) return adminCheck;

  const body = await req.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }

  const updated = await prisma.studio.update({
    where: { id: ctx.studioId },
    data: { ...parsed.data, logoUrl: parsed.data.logoUrl || null },
  });

  return NextResponse.json(updated);
}
