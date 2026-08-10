import { NextRequest, NextResponse } from "next/server";
import { isAuthError, requireAuth, requireBillingAccess } from "@/app/lib/auth-helpers";
import { prisma } from "@/app/lib/prisma";
import { createPortalSession } from "@/app/lib/billing";

export async function POST(req: NextRequest) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;

  const billingAccess = await requireBillingAccess(ctx);
  if (billingAccess) return billingAccess;

  const sub = await prisma.subscription.findUnique({
    where: { studioId: ctx.studioId },
    select: { stripeCustomerId: true },
  });

  if (!sub?.stripeCustomerId) {
    return NextResponse.json(
      { error: "Nenhuma assinatura ativa. Faça o upgrade primeiro." },
      { status: 400 }
    );
  }

  try {
    const origin = req.nextUrl.origin;
    const session = await createPortalSession(
      sub.stripeCustomerId,
      `${origin}/dashboard/billing?portal_return=true`
    );
    return NextResponse.json({ url: session.url });
  } catch (error: unknown) {
    console.error("[billing.portal] failed", {
      studioId: ctx.studioId,
      error: error instanceof Error ? error.message : String(error),
    });
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Não foi possível abrir o portal de cobrança." },
      { status: 500 },
    );
  }
}
