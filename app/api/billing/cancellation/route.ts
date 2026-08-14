import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isAuthError, requireAuth, requireBillingAccess } from "@/app/lib/auth-helpers";
import { syncStripeSubscription } from "@/app/lib/billing";
import { prisma } from "@/app/lib/prisma";
import { stripe } from "@/app/lib/stripe";
import { FREE_TEST_MODE } from "@/app/lib/plans";

const schema = z.object({
  action: z.enum(["schedule", "resume"]),
});

export async function POST(req: NextRequest) {
  if (FREE_TEST_MODE) {
    return NextResponse.json(
      { error: "A gestão de cobrança está desativada durante os testes gratuitos.", code: "FREE_TEST_MODE" },
      { status: 403 },
    );
  }

  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;

  const billingAccess = await requireBillingAccess(ctx);
  if (billingAccess) return billingAccess;

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Ação de cancelamento inválida." }, { status: 400 });
  }

  const stored = await prisma.subscription.findUnique({
    where: { studioId: ctx.studioId },
    select: {
      stripeSubscriptionId: true,
      status: true,
      cancelAtPeriodEnd: true,
    },
  });

  if (!stored?.stripeSubscriptionId || stored.status === "CANCELED") {
    return NextResponse.json(
      { error: "Nenhuma assinatura paga ativa foi encontrada." },
      { status: 409 },
    );
  }

  const cancelAtPeriodEnd = parsed.data.action === "schedule";
  if (stored.cancelAtPeriodEnd === cancelAtPeriodEnd) {
    return NextResponse.json({
      cancelAtPeriodEnd,
      unchanged: true,
    });
  }

  try {
    const subscription = await stripe.subscriptions.update(stored.stripeSubscriptionId, {
      cancel_at_period_end: cancelAtPeriodEnd,
    });
    await syncStripeSubscription(subscription, ctx.studioId);

    const item = subscription.items.data[0];
    const periodEnd = item?.current_period_end
      ? new Date(item.current_period_end * 1000).toISOString()
      : null;

    return NextResponse.json({
      cancelAtPeriodEnd: subscription.cancel_at_period_end,
      currentPeriodEnd: periodEnd,
    });
  } catch (error: unknown) {
    console.error("[billing.cancellation] failed", {
      studioId: ctx.studioId,
      action: parsed.data.action,
      error: error instanceof Error ? error.message : String(error),
    });
    return NextResponse.json(
      {
        error: error instanceof Error
          ? error.message
          : "Não foi possível atualizar o cancelamento da assinatura.",
      },
      { status: 500 },
    );
  }
}
