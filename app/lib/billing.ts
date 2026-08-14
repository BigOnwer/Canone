import { prisma } from "./prisma";
import { NextResponse } from "next/server";
import {
  FREE_TEST_MODE,
  PLAN_FEATURE_LABELS,
  PLAN_FEATURE_MINIMUM,
  PLANS,
  TEST_ACCESS_PLAN,
  getPlan,
  planIncludesFeature,
  type PlanFeature,
  type PlanKey,
} from "./plans";
import type Stripe from "stripe";
import type { SubscriptionStatus } from "@/app/generated/prisma/enums";

const ENTITLED_SUBSCRIPTION_STATUSES = new Set(["ACTIVE", "TRIALING"]);
const PAYMENT_PAUSED_SUBSCRIPTION_STATUSES = new Set(["PAST_DUE", "UNPAID", "INCOMPLETE"]);
const INACTIVE_PROJECT_STATUSES = new Set(["ENTREGUE", "CANCELADO"]);

export type ProjectAccessPolicy = {
  paymentPaused: boolean;
  subscriptionStatus: string;
  priorityLimit: number;
  activeProjectCount: number;
  selectedPriorityCount: number;
};

const STRIPE_SUBSCRIPTION_STATUS: Record<Stripe.Subscription.Status, SubscriptionStatus> = {
  trialing: "TRIALING",
  active: "ACTIVE",
  past_due: "PAST_DUE",
  canceled: "CANCELED",
  unpaid: "UNPAID",
  incomplete: "INCOMPLETE",
  incomplete_expired: "CANCELED",
  paused: "PAST_DUE",
};

function getEntitledPlan(plan: string, status: string): PlanKey {
  if (FREE_TEST_MODE) return TEST_ACCESS_PLAN;

  const normalizedPlan: PlanKey = Object.prototype.hasOwnProperty.call(PLANS, plan)
    ? (plan as PlanKey)
    : "free";

  if (normalizedPlan === "free") return "free";
  return ENTITLED_SUBSCRIPTION_STATUSES.has(status) ? normalizedPlan : "free";
}

export function isPaymentPausedSubscription(plan: string, status: string) {
  if (FREE_TEST_MODE) return false;
  return plan !== "free" && PAYMENT_PAUSED_SUBSCRIPTION_STATUSES.has(status);
}

export function isActiveProjectStatus(status: string) {
  return !INACTIVE_PROJECT_STATUSES.has(status);
}

export function isProjectLockedByBilling(
  project: { status: string; isPriority: boolean },
  policy: Pick<ProjectAccessPolicy, "paymentPaused">,
) {
  return policy.paymentPaused && isActiveProjectStatus(project.status) && !project.isPriority;
}

/**
 * Returns the project-access rules applied while a paid subscription is paused
 * after an unsuccessful payment. Historical projects remain available and the
 * free-plan project limit determines how many active priorities may be kept.
 */
export async function getProjectAccessPolicy(studioId: string): Promise<ProjectAccessPolicy> {
  const subscription = await getSubscription(studioId);
  const paymentPaused = isPaymentPausedSubscription(subscription.plan, subscription.status);
  const priorityLimit = FREE_TEST_MODE ? -1 : PLANS.free.limits.projects;

  if (!paymentPaused) {
    return {
      paymentPaused: false,
      subscriptionStatus: subscription.status,
      priorityLimit,
      activeProjectCount: 0,
      selectedPriorityCount: 0,
    };
  }

  const [activeProjectCount, selectedPriorityCount] = await Promise.all([
    prisma.project.count({
      where: { studioId, status: { notIn: ["ENTREGUE", "CANCELADO"] } },
    }),
    prisma.project.count({
      where: {
        studioId,
        isPriority: true,
        status: { notIn: ["ENTREGUE", "CANCELADO"] },
      },
    }),
  ]);

  return {
    paymentPaused,
    subscriptionStatus: subscription.status,
    priorityLimit,
    activeProjectCount,
    selectedPriorityCount,
  };
}

/**
 * Gets the subscription for a studio, or returns a default free plan object.
 */
export async function getSubscription(studioId: string) {
  const sub = await prisma.subscription.findUnique({
    where: { studioId },
  });

  if (!sub) {
    return {
      plan: "free" as PlanKey,
      status: "ACTIVE",
      cancelAtPeriodEnd: false,
      currentPeriodEnd: null,
      stripeSubscriptionId: null,
      stripeCustomerId: null,
      trialEnd: null,
    };
  }

  return {
    ...sub,
    plan: sub.plan as PlanKey,
  };
}

/**
 * Gets or creates a Stripe customer for a studio.
 */
export async function getOrCreateStripeCustomer(studioId: string, email: string, name: string) {
  const { stripe } = await import("./stripe");
  const existing = await prisma.subscription.findUnique({
    where: { studioId },
    select: { stripeCustomerId: true },
  });

  if (existing?.stripeCustomerId) {
    return existing.stripeCustomerId;
  }

  const customer = await stripe.customers.create({
    email,
    name,
    metadata: { studioId },  // studioId in metadata lets webhook resolve without DB lookup
  });

  // Upsert subscription record with customer ID
  await prisma.subscription.upsert({
    where: { studioId },
    create: {
      studioId,
      stripeCustomerId: customer.id,
      plan: "free",
      status: "ACTIVE",
    },
    update: {
      stripeCustomerId: customer.id,
    },
  });

  return customer.id;
}

/**
 * Creates a Stripe Checkout session for plan upgrade.
 */
export async function createCheckoutSession({
  studioId,
  priceId,
  customerId,
  successUrl,
  cancelUrl,
  trialPeriodDays,
}: {
  studioId: string;
  priceId: string;
  customerId: string;
  successUrl: string;
  cancelUrl: string;
  trialPeriodDays?: number;
}) {
  const { stripe } = await import("./stripe");
  const session = await stripe.checkout.sessions.create({
    customer: customerId,
    mode: "subscription",
    payment_method_types: ["card"],
    line_items: [{ price: priceId, quantity: 1 }],
    subscription_data: {
      ...(trialPeriodDays ? { trial_period_days: trialPeriodDays } : {}),
      metadata: { studioId },
    },
    metadata: { studioId },
    success_url: successUrl,
    cancel_url: cancelUrl,
    allow_promotion_codes: true,
    billing_address_collection: "required",
  });

  return session;
}

/**
 * Creates a Stripe Customer Portal session for managing billing.
 */
export async function createPortalSession(customerId: string, returnUrl: string) {
  const { stripe } = await import("./stripe");
  const session = await stripe.billingPortal.sessions.create({
    customer: customerId,
    return_url: returnUrl,
    locale: "pt-BR",
  });
  return session;
}

/**
 * Enables the Canonê prices in the default Customer Portal configuration.
 * Existing products and prices are preserved.
 */
async function ensurePlanChangePortalConfiguration(priceIds: string[]) {
  const { stripe } = await import("./stripe");
  const configurations = await stripe.billingPortal.configurations.list({
    active: true,
    is_default: true,
    limit: 1,
  });
  const configuration = configurations.data[0];
  if (!configuration) {
    throw new Error(
      "Ative o Portal do Cliente no Stripe para permitir trocas entre planos pagos.",
    );
  }

  const prices = await Promise.all(priceIds.map((priceId) => stripe.prices.retrieve(priceId)));
  const products = new Map<string, Set<string>>();

  for (const configured of configuration.features.subscription_update.products ?? []) {
    products.set(configured.product, new Set(configured.prices));
  }
  for (const price of prices) {
    const productId = typeof price.product === "string" ? price.product : price.product.id;
    const productPrices = products.get(productId) ?? new Set<string>();
    productPrices.add(price.id);
    products.set(productId, productPrices);
  }

  const updated = await stripe.billingPortal.configurations.update(configuration.id, {
    features: {
      subscription_update: {
        enabled: true,
        default_allowed_updates: ["price"],
        proration_behavior: "always_invoice",
        trial_update_behavior: "continue_trial",
        products: Array.from(products, ([product, configuredPrices]) => ({
          product,
          prices: Array.from(configuredPrices),
        })),
      },
    },
  });
  return updated.id;
}

/**
 * Opens Stripe's confirmation screen for changing an existing paid plan. It
 * displays proration details and handles failed payments and 3DS challenges.
 */
export async function createPlanChangePortalSession({
  customerId,
  subscriptionId,
  targetPriceId,
  availablePriceIds,
  returnUrl,
  completionUrl,
}: {
  customerId: string;
  subscriptionId: string;
  targetPriceId: string;
  availablePriceIds: string[];
  returnUrl: string;
  completionUrl: string;
}) {
  const { stripe } = await import("./stripe");
  const subscription = await stripe.subscriptions.retrieve(subscriptionId);
  const item = subscription.items.data[0];
  if (!item) throw new Error("A assinatura atual não possui um item de plano.");
  if (!['active', 'trialing'].includes(subscription.status)) {
    throw new Error(
      "Regularize a assinatura atual no portal de cobrança antes de trocar de plano.",
    );
  }
  if (item.price.id === targetPriceId) {
    throw new Error("Este já é o plano atual do estúdio.");
  }

  const configurationId = await ensurePlanChangePortalConfiguration(availablePriceIds);
  return stripe.billingPortal.sessions.create({
    customer: customerId,
    configuration: configurationId,
    return_url: returnUrl,
    locale: "pt-BR",
    flow_data: {
      type: "subscription_update_confirm",
      subscription_update_confirm: {
        subscription: subscription.id,
        items: [{ id: item.id, price: targetPriceId, quantity: 1 }],
      },
      after_completion: {
        type: "redirect",
        redirect: { return_url: completionUrl },
      },
    },
  });
}

/**
 * Persists the authoritative Stripe subscription state. Shared by webhooks
 * and the post-Checkout confirmation route so local development does not
 * depend on Stripe being able to reach localhost.
 */
export async function syncStripeSubscription(subscription: Stripe.Subscription, studioId: string) {
  const { getPlanFromPriceId } = await import("./stripe");
  const item = subscription.items.data[0];
  if (!item) throw new Error("A assinatura do Stripe não possui um item de plano.");

  const customerId = typeof subscription.customer === "string"
    ? subscription.customer
    : subscription.customer.id;
  const plan = getPlanFromPriceId(item.price.id);
  if (plan === "free") {
    throw new Error(`Preço do Stripe não reconhecido pelo Canonê: ${item.price.id}.`);
  }
  const status = STRIPE_SUBSCRIPTION_STATUS[subscription.status];
  const currentPeriodStart = item.current_period_start
    ? new Date(item.current_period_start * 1000)
    : null;
  const currentPeriodEnd = item.current_period_end
    ? new Date(item.current_period_end * 1000)
    : null;

  await prisma.$transaction([
    prisma.subscription.upsert({
      where: { studioId },
      create: {
        studioId,
        stripeCustomerId: customerId,
        stripeSubscriptionId: subscription.id,
        stripePriceId: item.price.id,
        plan,
        status,
        currentPeriodStart,
        currentPeriodEnd,
        cancelAtPeriodEnd: subscription.cancel_at_period_end,
        trialEnd: subscription.trial_end ? new Date(subscription.trial_end * 1000) : null,
      },
      update: {
        stripeCustomerId: customerId,
        stripeSubscriptionId: subscription.id,
        stripePriceId: item.price.id,
        plan,
        status,
        currentPeriodStart,
        currentPeriodEnd,
        cancelAtPeriodEnd: subscription.cancel_at_period_end,
        trialEnd: subscription.trial_end ? new Date(subscription.trial_end * 1000) : null,
      },
    }),
    prisma.studio.update({
      where: { id: studioId },
      data: { plan: ENTITLED_SUBSCRIPTION_STATUSES.has(status) ? plan : "free" },
    }),
  ]);

  return { plan, status };
}

/**
 * Checks if a studio can perform an action based on their plan.
 */
export async function checkPlanLimit(
  studioId: string,
  resource: "projects" | "members"
): Promise<{ allowed: boolean; plan: PlanKey; limit: number; current: number }> {
  const sub = await getSubscription(studioId);
  const planKey = getEntitledPlan(sub.plan, sub.status);
  const plan = getPlan(planKey);
  const limit = plan.limits[resource];

  let current = 0;
  if (resource === "projects") {
    current = await prisma.project.count({
      where: { studioId, status: { notIn: ["ENTREGUE", "CANCELADO"] } },
    });
  } else if (resource === "members") {
    current = await prisma.studioMember.count({ where: { studioId } });
  }

  return {
    allowed: current < limit,
    plan: planKey,
    limit: limit === Infinity ? -1 : limit,
    current,
  };
}

export async function checkPlanFeature(studioId: string, feature: PlanFeature) {
  const subscription = await getSubscription(studioId);
  const planKey = getEntitledPlan(subscription.plan, subscription.status);
  const plan = getPlan(planKey);
  return {
    allowed: planIncludesFeature(planKey, feature),
    plan: planKey,
    planName: plan.name,
    feature,
    featureName: PLAN_FEATURE_LABELS[feature],
    requiredPlan: PLAN_FEATURE_MINIMUM[feature],
  };
}

export async function requirePlanFeature(studioId: string, feature: PlanFeature) {
  const access = await checkPlanFeature(studioId, feature);
  if (access.allowed) return null;
  return NextResponse.json(
    {
      error: `${access.featureName} está disponível a partir do plano ${getPlan(access.requiredPlan).name}. Faça upgrade para continuar.`,
      code: "PLAN_UPGRADE_REQUIRED",
      upgrade: true,
      feature: access.feature,
      currentPlan: access.plan,
      requiredPlan: access.requiredPlan,
    },
    { status: 403 },
  );
}
