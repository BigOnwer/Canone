import { NextResponse } from "next/server";
import { canManageBilling, requireAuth, isAuthError } from "@/app/lib/auth-helpers";
import { getSubscription, checkPlanLimit, getProjectAccessPolicy } from "@/app/lib/billing";
import { FREE_TEST_MODE, PLANS, type PlanKey } from "@/app/lib/plans";

export async function GET() {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;

  const subscription = await getSubscription(ctx.studioId);
  const planKey = subscription.plan as PlanKey;
  const plan = PLANS[planKey] ?? PLANS.free;

  const [projectsLimit, membersLimit, userCanManageBilling, projectAccess] = await Promise.all([
    checkPlanLimit(ctx.studioId, "projects"),
    checkPlanLimit(ctx.studioId, "members"),
    canManageBilling(ctx),
    getProjectAccessPolicy(ctx.studioId),
  ]);

  return NextResponse.json({
    testMode: FREE_TEST_MODE,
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
    billingState: {
      paymentPaused: projectAccess.paymentPaused,
      subscriptionStatus: projectAccess.subscriptionStatus,
      priorityLimit: projectAccess.priorityLimit,
      activeProjectCount: projectAccess.activeProjectCount,
      selectedPriorityCount: projectAccess.selectedPriorityCount,
      selectionRequired: projectAccess.paymentPaused
        && projectAccess.activeProjectCount > 0
        && projectAccess.selectedPriorityCount === 0,
    },
  });
}
