// ⚠️  Este arquivo é seguro para importar no cliente (browser).
// Não importa o Stripe SDK nem usa variáveis de ambiente secretas.

/**
 * Durante a validação do produto, todos os recursos e limites ficam liberados
 * sem checkout. Defina NEXT_PUBLIC_FREE_TEST_MODE=false para restaurar os planos.
 */
export const FREE_TEST_MODE = process.env.NEXT_PUBLIC_FREE_TEST_MODE !== "false";

export const PLANS = {
  free: {
    name: "Free",
    price: 0,
    limits: { projects: 2, members: 1 },
    features: [
      "Até 2 projetos ativos",
      "1 usuário",
      "Briefing básico",
      "Controle de etapas",
    ],
  },
  pro: {
    name: "Pro",
    price: 97,
    limits: { projects: Infinity, members: 5 },
    features: [
      "Projetos ilimitados",
      "Até 5 usuários",
      "Portal do cliente",
      "Controle de horas",
      "Cotações & fornecedores",
      "Capacidade da equipe",
      "Relatórios avançados",
    ],
  },
  pro_ai: {
    name: "Pro IA",
    price: 106,
    limits: { projects: Infinity, members: 5 },
    features: [
      "Tudo do Pro",
      "Assistente IA contextual",
      "Análise inteligente de projetos",
      "Planejamento de etapas com IA",
      "Orçamentos gerados com IA",
      "Respostas a feedback com IA",
    ],
  },
  enterprise: {
    name: "Enterprise",
    price: 137,
    limits: { projects: Infinity, members: Infinity },
    features: [
      "Tudo do Pro IA",
      "Usuários ilimitados",
      "Projetos ilimitados",
      "Onboarding dedicado",
      "SLA garantido",
    ],
  },
} as const;

export type PlanKey = keyof typeof PLANS;

export const TEST_ACCESS_PLAN: PlanKey = "enterprise";

export type PlanFeature =
  | "clientPortal"
  | "timeTracking"
  | "quotes"
  | "suppliers"
  | "reports"
  | "capacity"
  | "ai";

export const PLAN_ORDER: PlanKey[] = ["free", "pro", "pro_ai", "enterprise"];

export const PLAN_FEATURE_MINIMUM: Record<PlanFeature, PlanKey> = {
  clientPortal: "pro",
  timeTracking: "pro",
  quotes: "pro",
  suppliers: "pro",
  reports: "pro",
  capacity: "pro",
  ai: "pro_ai",
};

export const PLAN_FEATURE_LABELS: Record<PlanFeature, string> = {
  clientPortal: "Portal do cliente e aprovações",
  timeTracking: "Gestão de horas",
  quotes: "Cotações",
  suppliers: "Fornecedores",
  reports: "Relatórios avançados",
  capacity: "Capacidade da equipe",
  ai: "Assistente de IA",
};

export function planIncludesFeature(plan: PlanKey, feature: PlanFeature) {
  if (FREE_TEST_MODE) return true;
  return PLAN_ORDER.indexOf(plan) >= PLAN_ORDER.indexOf(PLAN_FEATURE_MINIMUM[feature]);
}

/** Type-safe plan lookup with fallback to free */
export function getPlan(key: string) {
  return (PLANS as Record<string, (typeof PLANS)[PlanKey]>)[key] ?? PLANS.free;
}
