import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isAuthError, requireAuth, requireBillingAccess } from "@/app/lib/auth-helpers";
import { syncStripeSubscription } from "@/app/lib/billing";
import { stripe } from "@/app/lib/stripe";
import { FREE_TEST_MODE } from "@/app/lib/plans";

const confirmSchema = z.object({
  sessionId: z.string().startsWith("cs_"),
});

export async function POST(request: NextRequest) {
  if (FREE_TEST_MODE) {
    return NextResponse.json(
      { error: "A confirmação de checkout está desativada durante os testes gratuitos.", code: "FREE_TEST_MODE" },
      { status: 403 },
    );
  }

  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;

  const billingAccess = await requireBillingAccess(ctx);
  if (billingAccess) return billingAccess;

  const parsed = confirmSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Sessão de Checkout inválida." }, { status: 400 });
  }

  try {
    const checkout = await stripe.checkout.sessions.retrieve(parsed.data.sessionId, {
      expand: ["subscription"],
    });

    if (checkout.status !== "complete" || checkout.mode !== "subscription") {
      return NextResponse.json(
        { error: "O Checkout ainda não foi concluído." },
        { status: 409 },
      );
    }
    if (checkout.metadata?.studioId !== ctx.studioId) {
      return NextResponse.json({ error: "Esta sessão pertence a outro estúdio." }, { status: 403 });
    }
    if (!checkout.subscription) {
      return NextResponse.json({ error: "Assinatura não encontrada no Checkout." }, { status: 409 });
    }

    const subscription = typeof checkout.subscription === "string"
      ? await stripe.subscriptions.retrieve(checkout.subscription)
      : checkout.subscription;
    if (subscription.metadata?.studioId !== ctx.studioId) {
      return NextResponse.json({ error: "Assinatura vinculada a outro estúdio." }, { status: 403 });
    }

    const synced = await syncStripeSubscription(subscription, ctx.studioId);
    console.info("[billing.confirm] subscription synchronized", {
      studioId: ctx.studioId,
      sessionId: checkout.id,
      subscriptionId: subscription.id,
      plan: synced.plan,
      status: synced.status,
    });
    return NextResponse.json({ subscription: synced });
  } catch (error: unknown) {
    console.error("[billing.confirm] failed", {
      studioId: ctx.studioId,
      sessionId: parsed.data.sessionId,
      error: error instanceof Error ? error.message : String(error),
    });
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Não foi possível confirmar a assinatura." },
      { status: 500 },
    );
  }
}
