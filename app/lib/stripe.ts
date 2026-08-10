// ⚠️  SERVER-ONLY — nunca importe este arquivo em componentes cliente.
import Stripe from "stripe";

if (!process.env.STRIPE_SECRET_KEY) {
  throw new Error("STRIPE_SECRET_KEY is not set");
}

export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
  apiVersion: "2026-05-27.dahlia",
  typescript: true,
});

// Re-export plan helpers (server-side also needs them)
export { PLANS, getPlan, type PlanKey } from "./plans";

/** Returns plan key from a Stripe price ID */
export function getPlanFromPriceId(priceId: string | null | undefined): import("./plans").PlanKey {
  if (!priceId) return "free";
  if (priceId === process.env.STRIPE_PRICE_PRO_MONTHLY) return "pro";
  if (priceId === process.env.STRIPE_PRICE_PRO_AI_MONTHLY) return "pro_ai";
  if (priceId === process.env.STRIPE_PRICE_ENTERPRISE_MONTHLY) return "enterprise";
  return "free";
}
