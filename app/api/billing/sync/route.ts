import { NextResponse } from "next/server";
import { isAuthError, requireAuth, requireBillingAccess } from "@/app/lib/auth-helpers";
import { syncStripeSubscription } from "@/app/lib/billing";
import { prisma } from "@/app/lib/prisma";
import { stripe } from "@/app/lib/stripe";
import { FREE_TEST_MODE } from "@/app/lib/plans";

export async function POST() {
  if (FREE_TEST_MODE) {
    return NextResponse.json(
      { error: "A sincronização de cobrança está desativada durante os testes gratuitos.", code: "FREE_TEST_MODE" },
      { status: 403 },
    );
  }

  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;

  const billingAccess = await requireBillingAccess(ctx);
  if (billingAccess) return billingAccess;

  const stored = await prisma.subscription.findUnique({
    where: { studioId: ctx.studioId },
    select: {
      stripeCustomerId: true,
      stripeSubscriptionId: true,
    },
  });
  if (!stored?.stripeSubscriptionId || !stored.stripeCustomerId) {
    return NextResponse.json({ error: "Nenhuma assinatura do Stripe encontrada." }, { status: 404 });
  }

  try {
    const subscription = await stripe.subscriptions.retrieve(stored.stripeSubscriptionId);
    const customerId = typeof subscription.customer === "string"
      ? subscription.customer
      : subscription.customer.id;
    if (customerId !== stored.stripeCustomerId) {
      return NextResponse.json({ error: "A assinatura pertence a outro cliente." }, { status: 403 });
    }

    const synced = await syncStripeSubscription(subscription, ctx.studioId);
    console.info("[billing.sync] subscription synchronized", {
      studioId: ctx.studioId,
      subscriptionId: subscription.id,
      plan: synced.plan,
      status: synced.status,
    });
    return NextResponse.json({ subscription: synced });
  } catch (error: unknown) {
    console.error("[billing.sync] failed", {
      studioId: ctx.studioId,
      subscriptionId: stored.stripeSubscriptionId,
      error: error instanceof Error ? error.message : String(error),
    });
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Não foi possível atualizar a assinatura." },
      { status: 500 },
    );
  }
}
