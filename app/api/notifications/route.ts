import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/app/lib/prisma";
import { requireAuth, isAuthError } from "@/app/lib/auth-helpers";

export const dynamic = "force-dynamic";

const readSchema = z.object({ id: z.string().min(1).optional() });

export async function GET() {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;

  const notifications = await prisma.notification.findMany({
    where: { userId: ctx.userId },
    orderBy: { createdAt: "desc" },
    take: 30,
    select: {
      id: true,
      projectId: true,
      type: true,
      title: true,
      body: true,
      data: true,
      readAt: true,
      createdAt: true,
    },
  });

  return NextResponse.json(notifications, { headers: { "Cache-Control": "no-store" } });
}

export async function PATCH(request: NextRequest) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;

  const parsed = readSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Notificação inválida." }, { status: 400 });

  await prisma.notification.updateMany({
    where: {
      userId: ctx.userId,
      ...(parsed.data.id ? { id: parsed.data.id } : { readAt: null }),
    },
    data: { readAt: new Date() },
  });

  return NextResponse.json({ ok: true });
}
