import { NextRequest, NextResponse } from "next/server";
import { isAuthError, requireAuth, requireBillingAccess } from "@/app/lib/auth-helpers";
import { prisma } from "@/app/lib/prisma";
import {
  getOrCreateStripeCustomer,
  createCheckoutSession,
  createPlanChangePortalSession,
} from "@/app/lib/billing";
import { z } from "zod";
import { FREE_TEST_MODE } from "@/app/lib/plans";

const schema = z.object({
  plan: z.enum(["pro", "pro_ai", "enterprise"]),
});

const PRICE_IDS: Record<"pro" | "pro_ai" | "enterprise", string | undefined> = {
  pro: process.env.STRIPE_PRICE_PRO_MONTHLY,
  pro_ai: process.env.STRIPE_PRICE_PRO_AI_MONTHLY,
  enterprise: process.env.STRIPE_PRICE_ENTERPRISE_MONTHLY,
};

export async function POST(req: NextRequest) {
  if (FREE_TEST_MODE) {
    return NextResponse.json(
      {
        error: "O checkout está desativado durante os testes gratuitos do Canonê.",
        code: "FREE_TEST_MODE",
      },
      { status: 403 },
    );
  }

  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;

  const billingAccess = await requireBillingAccess(ctx);
  if (billingAccess) return billingAccess;

  const body = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Plano inválido" }, { status: 400 });
  }

  const { plan } = parsed.data;
  const priceId = PRICE_IDS[plan];

  if (!priceId) {
    return NextResponse.json(
      { error: `STRIPE_PRICE_${plan.toUpperCase()}_MONTHLY não configurado no .env` },
      { status: 500 }
    );
  }

  const [studio, user] = await Promise.all([
    prisma.studio.findUnique({
      where: { id: ctx.studioId },
      select: {
        id: true,
        name: true,
        subscription: {
          select: {
            stripeCustomerId: true,
            stripeSubscriptionId: true,
            status: true,
            trialEnd: true,
            currentPeriodStart: true,
          },
        },
      },
    }),
    prisma.user.findUnique({
      where: { id: ctx.userId },
      select: { email: true },
    }),
  ]);

  if (!studio) {
    return NextResponse.json({ error: "Estúdio não encontrado" }, { status: 404 });
  }

  if (!user?.email) {
    return NextResponse.json({ error: "Email do usuário não encontrado" }, { status: 404 });
  }

  try {
    console.info("[billing.checkout] creating session", {
      studioId: ctx.studioId,
      userId: ctx.userId,
      plan,
    });
    const customerId = await getOrCreateStripeCustomer(
      ctx.studioId,
      user.email,
      studio.name
    );

    const origin = req.nextUrl.origin;

    if (
      studio.subscription?.stripeCustomerId &&
      studio.subscription.stripeSubscriptionId &&
      ["ACTIVE", "TRIALING"].includes(studio.subscription.status)
    ) {
      const paidPriceIds = Object.values(PRICE_IDS).filter(
        (configuredPriceId): configuredPriceId is string => Boolean(configuredPriceId),
      );
      const portalSession = await createPlanChangePortalSession({
        customerId: studio.subscription.stripeCustomerId,
        subscriptionId: studio.subscription.stripeSubscriptionId,
        targetPriceId: priceId,
        availablePriceIds: paidPriceIds,
        returnUrl: `${origin}/dashboard/billing?portal_return=true`,
        completionUrl: `${origin}/dashboard/billing?updated=true`,
      });
      console.info("[billing.checkout] plan change portal created", {
        studioId: ctx.studioId,
        plan,
        portalSessionId: portalSession.id,
      });
      return NextResponse.json({ url: portalSession.url, flow: "plan_change" });
    }

    if (
      studio.subscription?.stripeSubscriptionId &&
      !["CANCELED"].includes(studio.subscription.status)
    ) {
      return NextResponse.json(
        { error: "Regularize a assinatura atual antes de trocar de plano." },
        { status: 409 },
      );
    }

    const session = await createCheckoutSession({
      studioId: ctx.studioId,
      priceId,
      customerId,
      successUrl: `${origin}/dashboard/billing?success=true&session_id={CHECKOUT_SESSION_ID}`,
      cancelUrl: `${origin}/dashboard/billing?canceled=true`,
      trialPeriodDays:
        studio.subscription?.trialEnd || studio.subscription?.currentPeriodStart
          ? undefined
          : 14,
    });

    if (!session.url) throw new Error("O Stripe não retornou a URL do Checkout.");
    console.info("[billing.checkout] session created", {
      studioId: ctx.studioId,
      plan,
      sessionId: session.id,
    });
    return NextResponse.json({ url: session.url });
  } catch (error: unknown) {
    console.error("[billing.checkout] failed", {
      studioId: ctx.studioId,
      plan,
      error: error instanceof Error ? error.message : String(error),
    });
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Erro ao criar sessão de pagamento" },
      { status: 500 }
    );
  }
}
