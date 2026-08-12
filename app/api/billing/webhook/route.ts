import { NextRequest, NextResponse } from "next/server";
import type Stripe from "stripe";
import { syncStripeSubscription } from "@/app/lib/billing";
import { prisma } from "@/app/lib/prisma";
import { stripe } from "@/app/lib/stripe";

export const dynamic = "force-dynamic";

async function resolveStudioId(
  customerId: string,
  subscriptionMetadata?: Stripe.Metadata | null,
  sessionMetadata?: Stripe.Metadata | null,
): Promise<string | null> {
  if (subscriptionMetadata?.studioId) return subscriptionMetadata.studioId;
  if (sessionMetadata?.studioId) return sessionMetadata.studioId;

  try {
    const customer = await stripe.customers.retrieve(customerId);
    if (!customer.deleted && customer.metadata?.studioId) {
      return customer.metadata.studioId;
    }
  } catch (error) {
    console.warn("[billing.webhook] customer metadata lookup failed", {
      customerId,
      error: error instanceof Error ? error.message : String(error),
    });
  }

  const existing = await prisma.subscription.findUnique({
    where: { stripeCustomerId: customerId },
    select: { studioId: true },
  });
  return existing?.studioId ?? null;
}

function subscriptionCustomerId(subscription: Stripe.Subscription) {
  return typeof subscription.customer === "string"
    ? subscription.customer
    : subscription.customer.id;
}

function invoiceSubscriptionId(invoice: Stripe.Invoice) {
  const subscription = invoice.parent?.subscription_details?.subscription;
  if (!subscription) return null;
  return typeof subscription === "string" ? subscription : subscription.id;
}

async function synchronizeInvoiceSubscription(invoice: Stripe.Invoice, paymentFailed = false) {
  const subscriptionId = invoiceSubscriptionId(invoice);
  if (!subscriptionId) return;

  const subscription = await stripe.subscriptions.retrieve(subscriptionId);
  const studioId = await resolveStudioId(
    subscriptionCustomerId(subscription),
    subscription.metadata,
  );
  if (!studioId) {
    throw new Error(`Studio não encontrado para a assinatura ${subscription.id}.`);
  }
  const synchronized = await syncStripeSubscription(subscription, studioId);

  // Stripe normally changes the subscription to past_due before this event,
  // but applying the pause explicitly guarantees immediate access revocation
  // even when event ordering briefly exposes the previous active status.
  if (paymentFailed && ["ACTIVE", "TRIALING"].includes(synchronized.status)) {
    await prisma.$transaction([
      prisma.subscription.update({
        where: { studioId },
        data: { status: "PAST_DUE" },
      }),
      prisma.studio.update({
        where: { id: studioId },
        data: { plan: "free" },
      }),
    ]);
  }
}

export async function POST(request: NextRequest) {
  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json({ error: "Missing stripe-signature header" }, { status: 400 });
  }
  if (!process.env.STRIPE_WEBHOOK_SECRET) {
    return NextResponse.json({ error: "Webhook secret not configured" }, { status: 500 });
  }

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(
      await request.text(),
      signature,
      process.env.STRIPE_WEBHOOK_SECRET,
    );
  } catch (error) {
    console.error("[billing.webhook] invalid signature", {
      error: error instanceof Error ? error.message : String(error),
    });
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Invalid signature" },
      { status: 400 },
    );
  }

  console.info("[billing.webhook] received", { eventId: event.id, type: event.type });

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const checkout = event.data.object as Stripe.Checkout.Session;
        if (!checkout.subscription) break;

        const subscriptionId = typeof checkout.subscription === "string"
          ? checkout.subscription
          : checkout.subscription.id;
        const subscription = await stripe.subscriptions.retrieve(subscriptionId);
        const studioId = await resolveStudioId(
          subscriptionCustomerId(subscription),
          subscription.metadata,
          checkout.metadata,
        );
        if (!studioId) throw new Error(`Studio não encontrado para o Checkout ${checkout.id}.`);
        await syncStripeSubscription(subscription, studioId);
        break;
      }

      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.trial_will_end": {
        const eventSubscription = event.data.object as Stripe.Subscription;
        // Webhook delivery order is not guaranteed. Always retrieve the latest
        // Stripe state so an older event cannot accidentally unlock a paused plan.
        const subscription = await stripe.subscriptions.retrieve(eventSubscription.id);
        const studioId = await resolveStudioId(
          subscriptionCustomerId(subscription),
          subscription.metadata,
        );
        if (!studioId) throw new Error(`Studio não encontrado para a assinatura ${subscription.id}.`);
        await syncStripeSubscription(subscription, studioId);
        break;
      }

      case "customer.subscription.deleted": {
        const subscription = event.data.object as Stripe.Subscription;
        const existing = await prisma.subscription.findUnique({
          where: { stripeSubscriptionId: subscription.id },
          select: { studioId: true },
        });
        const studioId = existing?.studioId ?? await resolveStudioId(
          subscriptionCustomerId(subscription),
          subscription.metadata,
        );
        if (!studioId) break;

        await prisma.$transaction([
          prisma.subscription.updateMany({
            where: { studioId },
            data: {
              status: "CANCELED",
              plan: "free",
              stripeSubscriptionId: null,
              stripePriceId: null,
            },
          }),
          prisma.studio.update({ where: { id: studioId }, data: { plan: "free" } }),
        ]);
        break;
      }

      case "invoice.payment_succeeded": {
        await synchronizeInvoiceSubscription(event.data.object as Stripe.Invoice);
        break;
      }

      case "invoice.payment_failed": {
        await synchronizeInvoiceSubscription(event.data.object as Stripe.Invoice, true);
        break;
      }

      default:
        console.info("[billing.webhook] ignored", { eventId: event.id, type: event.type });
    }
  } catch (error) {
    console.error("[billing.webhook] processing failed", {
      eventId: event.id,
      type: event.type,
      error: error instanceof Error ? error.message : String(error),
    });
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Webhook processing failed", received: false },
      { status: 500 },
    );
  }

  return NextResponse.json({ received: true });
}
