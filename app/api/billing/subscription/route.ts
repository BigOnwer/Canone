import { NextResponse } from "next/server";
import { canManageBilling, requireAuth, isAuthError } from "@/app/lib/auth-helpers";
import { getSubscription, checkPlanLimit } from "@/app/lib/billing";
import { PLANS, type PlanKey } from "@/app/lib/stripe";

export async function GET() {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;

  const subscription = await getSubscription(ctx.studioId);
  const planKey = subscription.plan as PlanKey;
  const plan = PLANS[planKey] ?? PLANS.free;

  const [projectsLimit, membersLimit, userCanManageBilling] = await Promise.all([
    checkPlanLimit(ctx.studioId, "projects"),
    checkPlanLimit(ctx.studioId, "members"),
    canManageBilling(ctx),
  ]);

  return NextResponse.json({
    accessPlan: projectsLimit.plan,
    subscription: {
      ...subscription,
      planDetails: plan,
    },
    usage: {
      projects: projectsLimit,
      members: membersLimit,
    },
    canManageBilling: userCanManageBilling,
  });
}
