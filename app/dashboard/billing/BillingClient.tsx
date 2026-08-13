"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  CheckCircle2, Zap, Building2, ArrowRight, AlertCircle,
  Loader2, CreditCard, Users, FolderOpen,
  Shield, RefreshCw, XCircle, ArrowLeft, X, CalendarClock, Undo2
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { PLAN_ORDER, PLANS, type PlanKey } from "@/app/lib/plans";

interface SubscriptionData {
  plan: PlanKey;
  status: string;
  cancelAtPeriodEnd: boolean;
  currentPeriodEnd: string | null;
  trialEnd: string | null;
  stripeSubscriptionId: string | null;
  stripeCustomerId: string | null;
  planDetails: typeof PLANS[PlanKey];
}

interface BillingState {
  paymentPaused: boolean;
  priorityLimit: number;
  activeProjectCount: number;
  selectedPriorityCount: number;
  selectionRequired: boolean;
}

interface UsageData {
  projects: { allowed: boolean; plan: PlanKey; limit: number; current: number };
  members: { allowed: boolean; plan: PlanKey; limit: number; current: number };
}

const statusConfig: Record<string, { label: string; color: string; icon: LucideIcon }> = {
  TRIALING:   { label: "Trial ativo",       color: "bg-blue-100 text-blue-700",   icon: Zap },
  ACTIVE:     { label: "Ativo",             color: "bg-green-100 text-green-700", icon: CheckCircle2 },
  PAST_DUE:   { label: "Pagamento pendente",color: "bg-amber-100 text-amber-700", icon: AlertCircle },
  CANCELED:   { label: "Cancelado",         color: "bg-red-100 text-red-600",     icon: XCircle },
  UNPAID:     { label: "Inadimplente",      color: "bg-red-100 text-red-600",     icon: XCircle },
  INCOMPLETE: { label: "Incompleto",        color: "bg-slate-100 text-slate-600", icon: AlertCircle },
};

function formatBillingDate(value: string | null | undefined) {
  if (!value) return "o fim do período atual";
  return new Date(value).toLocaleDateString("pt-BR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function formatPlanLimit(value: number) {
  return value === Infinity ? "Ilimitados" : String(value);
}

interface BillingClientProps {
  onBack?: () => void;
}

export default function BillingClient({ onBack }: BillingClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [subscription, setSubscription] = useState<SubscriptionData | null>(null);
  const [accessPlan, setAccessPlan] = useState<PlanKey>("free");
  const [usage, setUsage] = useState<UsageData | null>(null);
  const [canManageBilling, setCanManageBilling] = useState(false);
  const [billingState, setBillingState] = useState<BillingState | null>(null);
  const [loading, setLoading] = useState(true);
  const [upgrading, setUpgrading] = useState<PlanKey | null>(null);
  const [openingPortal, setOpeningPortal] = useState(false);
  const [pendingPlan, setPendingPlan] = useState<PlanKey | null>(null);
  const [changingCancellation, setChangingCancellation] = useState<"schedule" | "resume" | null>(null);
  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const showToast = useCallback((type: "success" | "error", message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 5000);
  }, []);

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/billing/subscription");
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Não foi possível carregar a assinatura.");
      setSubscription(data.subscription);
      setAccessPlan(data.accessPlan ?? "free");
      setUsage(data.usage);
      setCanManageBilling(data.canManageBilling === true);
      setBillingState(data.billingState ?? null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const checkoutSucceeded = searchParams.get("success") === "true";
    const checkoutCanceled = searchParams.get("canceled") === "true";
    const planUpdated = searchParams.get("updated") === "true";
    const portalReturn = searchParams.get("portal_return") === "true";
    const sessionId = searchParams.get("session_id");

    async function initialize() {
      if (checkoutSucceeded) {
        try {
          if (!sessionId) throw new Error("A sessão de Checkout não foi informada.");
          const response = await fetch("/api/billing/confirm", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ sessionId }),
          });
          const data = await response.json();
          if (!response.ok) throw new Error(data.error ?? "Não foi possível confirmar a assinatura.");
          if (active) showToast("success", "Assinatura ativada com sucesso!");
        } catch (error) {
          if (active) {
            showToast(
              "error",
              error instanceof Error ? error.message : "Não foi possível confirmar a assinatura.",
            );
          }
        }
      } else if (planUpdated || portalReturn) {
        try {
          const response = await fetch("/api/billing/sync", { method: "POST" });
          const data = await response.json();
          if (!response.ok) throw new Error(data.error ?? "Não foi possível atualizar a assinatura.");
          if (active && planUpdated) showToast("success", "Plano atualizado com sucesso!");
        } catch (error) {
          if (active) {
            showToast(
              "error",
              error instanceof Error ? error.message : "Não foi possível atualizar a assinatura.",
            );
          }
        }
      } else if (checkoutCanceled && active) {
        showToast("error", "Pagamento cancelado. Você pode tentar novamente quando quiser.");
      }

      try {
        await load();
      } catch (error) {
        if (active) {
          showToast(
            "error",
            error instanceof Error ? error.message : "Não foi possível carregar a assinatura.",
          );
        }
      }

      if (active && (checkoutSucceeded || checkoutCanceled || planUpdated || portalReturn)) {
        router.replace("/dashboard/billing", { scroll: false });
      }
    }

    void initialize();
    return () => { active = false; };
  }, [load, router, searchParams, showToast]);

  useEffect(() => {
    if (!pendingPlan) return;

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !upgrading && !changingCancellation) {
        setPendingPlan(null);
      }
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [changingCancellation, pendingPlan, upgrading]);

  const handlePaidPlanChange = async (plan: PlanKey) => {
    if (plan === "free") return;
    setUpgrading(plan);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      if (typeof data.url !== "string") throw new Error("O Stripe não retornou uma URL válida.");
      window.location.assign(data.url);
    } catch (error: unknown) {
      showToast("error", error instanceof Error ? error.message : "Erro ao iniciar pagamento");
      setUpgrading(null);
    }
  };

  const handleCancellation = async (action: "schedule" | "resume") => {
    setChangingCancellation(action);
    try {
      const response = await fetch("/api/billing/cancellation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error ?? "Não foi possível atualizar sua assinatura.");
      }

      await load();
      if (action === "schedule") {
        setPendingPlan(null);
        showToast(
          "success",
          `Cancelamento agendado. Seu acesso continua até ${formatBillingDate(data.currentPeriodEnd ?? subscription?.currentPeriodEnd)}.`,
        );
      } else {
        showToast("success", "Cancelamento desfeito. Sua assinatura continuará ativa.");
      }
    } catch (error: unknown) {
      showToast(
        "error",
        error instanceof Error ? error.message : "Não foi possível atualizar sua assinatura.",
      );
    } finally {
      setChangingCancellation(null);
    }
  };

  const confirmPlanChange = () => {
    if (!pendingPlan) return;
    if (pendingPlan === "free") {
      void handleCancellation("schedule");
      return;
    }
    void handlePaidPlanChange(pendingPlan);
  };

  const handlePortal = async () => {
    setOpeningPortal(true);
    try {
      const res = await fetch("/api/billing/portal", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      if (typeof data.url !== "string") throw new Error("O Stripe não retornou uma URL válida.");
      window.location.assign(data.url);
    } catch (error: unknown) {
      showToast("error", error instanceof Error ? error.message : "Erro ao abrir portal de billing");
      setOpeningPortal(false);
    }
  };

  if (loading) return (
    <div className="flex items-center justify-center h-96">
      <Loader2 size={28} className="animate-spin text-violet-400" />
    </div>
  );

  const currentPlan = subscription?.plan ?? accessPlan;
  const statusInfo = statusConfig[subscription?.status ?? "ACTIVE"] ?? statusConfig.ACTIVE;
  const StatusIcon = statusInfo.icon;
  const pendingPlanIsDowngrade = pendingPlan
    ? PLAN_ORDER.indexOf(pendingPlan) < PLAN_ORDER.indexOf(currentPlan)
    : false;

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Toast */}
      {toast && (
        <div className={`fixed top-6 right-6 z-50 flex items-center gap-3 px-5 py-3 rounded-2xl shadow-lg text-sm font-medium transition-all ${toast.type === "success" ? "bg-green-600 text-white" : "bg-red-600 text-white"}`}>
          {toast.type === "success" ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
          {toast.message}
        </div>
      )}

      <div className="mb-8 flex items-start gap-3">
        <button onClick={onBack ?? (() => router.push("/dashboard"))} className="mt-0.5 flex h-9 w-9 items-center justify-center border border-violet-200 bg-white text-violet-600 hover:bg-violet-50" title="Voltar ao dashboard">
          <ArrowLeft size={16} />
        </button>
        <div>
        <h1 className="text-2xl font-bold text-violet-900">Plano & Faturamento</h1>
        <p className="text-slate-400 text-sm mt-0.5">Gerencie sua assinatura e método de pagamento</p>
      </div>
      </div>

      {/* Current plan card */}
      <div className="mb-8 rounded-2xl border border-violet-200 bg-white p-5 sm:p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 bg-violet-100 rounded-xl flex items-center justify-center">
                <Building2 size={18} className="text-violet-600" />
              </div>
              <div>
                <p className="text-xs text-slate-400 font-medium">Plano contratado</p>
                <div className="flex items-center gap-2">
                  <h2 className="text-xl font-bold text-violet-900">{PLANS[currentPlan].name}</h2>
                  <span className={`text-xs px-2.5 py-1 rounded-full font-semibold ${statusInfo.color}`}>
                    <StatusIcon size={11} className="inline mr-1" />
                    {statusInfo.label}
                  </span>
                </div>
              </div>
            </div>

            {subscription?.trialEnd && subscription.status === "TRIALING" && (
              <div className="flex items-center gap-2 bg-blue-50 border border-blue-100 text-blue-700 text-xs px-3 py-2 rounded-xl mb-3">
                <Zap size={12} />
                Trial gratuito até {formatBillingDate(subscription.trialEnd)}
              </div>
            )}

            {subscription?.currentPeriodEnd && subscription.status === "ACTIVE" && (
              <p className="text-sm text-slate-500">
                Próxima cobrança: <strong className="text-slate-700">{formatBillingDate(subscription.currentPeriodEnd)}</strong>
              </p>
            )}

            {subscription?.cancelAtPeriodEnd && (
              <div className="flex items-center gap-2 bg-amber-50 border border-amber-200 text-amber-700 text-sm px-3 py-2 rounded-xl mt-2">
                <AlertCircle size={14} />
                Cancelamento agendado para {formatBillingDate(subscription.currentPeriodEnd)}. Você mantém o acesso até essa data.
              </div>
            )}

            {billingState?.paymentPaused && (
              <div className="mt-2 flex max-w-xl items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                <AlertCircle size={14} className="mt-0.5 flex-none" />
                <span>
                  Pagamento não concluído. O plano está pausado e o acesso foi limitado temporariamente ao Free.
                  Apenas {billingState.priorityLimit} projetos ativos escolhidos como prioridade ficam disponíveis.
                </span>
              </div>
            )}
          </div>

          <div className="flex w-full flex-col gap-2 sm:w-auto sm:items-end">
            {subscription?.stripeCustomerId && canManageBilling && (
              <button onClick={handlePortal} disabled={openingPortal}
                className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-violet-200 px-4 text-sm font-semibold text-violet-600 transition-all hover:bg-violet-50 disabled:opacity-50">
                {openingPortal ? <Loader2 size={14} className="animate-spin" /> : <CreditCard size={14} />}
                Gerenciar pagamento
              </button>
            )}
            <button onClick={load} className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 text-sm text-slate-500 transition-all hover:bg-slate-50">
              <RefreshCw size={13} />
              Atualizar
            </button>
          </div>
        </div>

        {/* Usage meters */}
        {usage && (
          <div className="mt-6 grid grid-cols-1 gap-4 border-t border-violet-50 pt-6 sm:grid-cols-2">
            {[
              { label: "Projetos ativos", icon: FolderOpen, data: usage.projects },
              { label: "Membros da equipe", icon: Users, data: usage.members },
            ].map(({ label, icon: Icon, data }) => (
              <div key={label} className="bg-violet-50 rounded-xl p-4">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <Icon size={14} className="text-violet-500" />
                    <span className="text-xs font-semibold text-slate-600">{label}</span>
                  </div>
                  <span className="text-xs font-bold text-violet-700">
                    {data.current} / {data.limit === -1 ? "∞" : data.limit}
                  </span>
                </div>
                <div className="h-2 bg-violet-200 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      data.limit === -1 ? "w-1/4 bg-violet-400" :
                      data.current / data.limit > 0.9 ? "bg-red-400" :
                      data.current / data.limit > 0.7 ? "bg-amber-400" : "bg-violet-500"
                    }`}
                    style={{ width: data.limit === -1 ? "25%" : `${Math.min((data.current / data.limit) * 100, 100)}%` }}
                  />
                </div>
                {!data.allowed && (
                  <p className="text-xs text-red-600 mt-1.5 font-medium">
                    Limite atingido — faça upgrade para adicionar mais
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {!canManageBilling && (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-800">
          <Shield size={17} className="mt-0.5 flex-shrink-0" />
          <div>
            <p className="text-sm font-semibold">Gerenciamento restrito ao administrador</p>
            <p className="mt-0.5 text-xs">
              Peça a um administrador do estúdio para alterar o plano ou o método de pagamento.
            </p>
          </div>
        </div>
      )}

      {/* Plan cards */}
      <div>
        <h2 className="text-lg font-bold text-violet-900 mb-4">Escolha seu plano</h2>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">
          {PLAN_ORDER.map((planKey) => {
            const plan = PLANS[planKey];
            const isCurrent = planKey === currentPlan;
            const isUpgrade = PLAN_ORDER.indexOf(planKey) > PLAN_ORDER.indexOf(currentPlan);
            const isFeatured = planKey === "pro_ai";
            const hasPendingCancellation = subscription?.cancelAtPeriodEnd === true;
            const planChangeDisabled = !canManageBilling
              || upgrading !== null
              || changingCancellation !== null
              || hasPendingCancellation;

            return (
              <div key={planKey} className={`relative rounded-2xl border p-6 flex flex-col transition-all ${
                isCurrent ? "border-violet-400 bg-violet-50 ring-2 ring-violet-300" :
                isFeatured ? "border-violet-300 bg-white hover:border-violet-400 hover:shadow-md hover:shadow-violet-100" :
                "border-violet-100 bg-white hover:border-violet-200"
              }`}>
                {isCurrent && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-violet-600 text-white text-xs font-bold px-3 py-1 rounded-full whitespace-nowrap">
                    Plano atual
                  </div>
                )}
                {isFeatured && !isCurrent && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-amber-400 text-amber-900 text-xs font-bold px-3 py-1 rounded-full whitespace-nowrap">
                    ✨ IA incluída
                  </div>
                )}

                <div className="mb-5">
                  <h3 className="text-base font-bold text-violet-900 mb-1">{plan.name}</h3>
                  <div className="flex items-end gap-1 mb-4">
                    <span className="text-3xl font-black text-violet-900">
                      {plan.price === 0 ? "R$ 0" : `R$ ${plan.price}`}
                    </span>
                    {plan.price > 0 && <span className="text-sm text-slate-400 pb-1">/mês</span>}
                  </div>
                  {plan.price > 0 && (
                    <p className="text-xs text-green-600 font-medium bg-green-50 px-2.5 py-1 rounded-lg inline-block">
                      14 dias grátis
                    </p>
                  )}
                </div>

                <ul className="space-y-2 flex-1 mb-6">
                  {plan.features.map(f => (
                    <li key={f} className="flex items-start gap-2 text-sm">
                      <CheckCircle2 size={14} className="text-violet-500 flex-shrink-0 mt-0.5" />
                      <span className="text-slate-600">{f}</span>
                    </li>
                  ))}
                </ul>

                {isCurrent ? (
                  <div className="w-full text-center py-2.5 rounded-xl text-sm font-semibold text-violet-600 bg-violet-100">
                    Plano atual
                  </div>
                ) : (
                  <button
                    onClick={() => setPendingPlan(planKey)}
                    disabled={planChangeDisabled}
                    title={
                      !canManageBilling
                        ? "Somente administradores podem alterar o plano"
                        : hasPendingCancellation
                          ? "Desfaça o cancelamento agendado antes de trocar de plano"
                          : undefined
                    }
                    className={`flex min-h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-55 ${
                      isUpgrade
                        ? "bg-violet-600 text-white shadow-sm shadow-violet-200 hover:bg-violet-700"
                        : "border border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50"
                    }`}
                  >
                    {!canManageBilling ? (
                      <><Shield size={14} />Somente administrador</>
                    ) : hasPendingCancellation ? (
                      <><CalendarClock size={14} />Cancelamento agendado</>
                    ) : upgrading === planKey ? (
                      <><Loader2 size={14} className="animate-spin" />Aguarde...</>
                    ) : isUpgrade ? (
                      <><ArrowRight size={14} />Fazer upgrade</>
                    ) : planKey === "free" ? (
                      <><CalendarClock size={14} />Migrar para o Free</>
                    ) : (
                      <>Fazer downgrade</>
                    )}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {currentPlan !== "free" && (
        <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6" aria-labelledby="cancellation-title">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="max-w-2xl">
              <div className="flex items-center gap-2">
                <CalendarClock size={18} className={subscription?.cancelAtPeriodEnd ? "text-amber-600" : "text-slate-500"} />
                <h2 id="cancellation-title" className="font-bold text-slate-900">
                  {subscription?.cancelAtPeriodEnd ? "Cancelamento agendado" : "Cancelamento da assinatura"}
                </h2>
              </div>
              {subscription?.cancelAtPeriodEnd ? (
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  Seu plano continua ativo até <strong>{formatBillingDate(subscription.currentPeriodEnd)}</strong>.
                  Depois disso, o estúdio será migrado para o Free. Você pode desfazer o cancelamento até essa data.
                </p>
              ) : (
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  O cancelamento acontece somente no fim do período já pago. Projetos e dados não são apagados,
                  mas os recursos pagos e os itens acima dos limites do Free ficam indisponíveis após essa data.
                </p>
              )}
            </div>

            {subscription?.cancelAtPeriodEnd ? (
              <button
                type="button"
                onClick={() => void handleCancellation("resume")}
                disabled={!canManageBilling || changingCancellation !== null}
                className="flex min-h-11 w-full flex-none items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white transition-colors hover:bg-black disabled:opacity-50 sm:w-auto"
              >
                {changingCancellation === "resume" ? (
                  <><Loader2 size={15} className="animate-spin" />Reativando...</>
                ) : (
                  <><Undo2 size={15} />Desfazer cancelamento</>
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setPendingPlan("free")}
                disabled={!canManageBilling || changingCancellation !== null}
                className="min-h-11 w-full flex-none rounded-xl border border-red-200 bg-white px-4 text-sm font-semibold text-red-700 transition-colors hover:bg-red-50 disabled:opacity-50 sm:w-auto"
              >
                {canManageBilling ? "Cancelar assinatura" : "Somente administrador"}
              </button>
            )}
          </div>
        </section>
      )}

      {/* Security note */}
      <div className="flex items-center gap-3 mt-8 p-4 bg-slate-50 rounded-xl border border-slate-100">
        <Shield size={16} className="text-slate-400 flex-shrink-0" />
        <p className="text-xs text-slate-500">
          Pagamentos processados com segurança via <strong>Stripe</strong>. Não armazenamos dados de cartão. 
          Cancele quando quiser — sem multa ou fidelidade.
        </p>
      </div>

      {pendingPlan && (
        <div
          className="fixed inset-0 z-[70] flex items-end justify-center bg-black/55 p-0 backdrop-blur-sm sm:items-center sm:p-6"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !upgrading && !changingCancellation) {
              setPendingPlan(null);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="plan-change-title"
            className="max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl bg-white shadow-2xl sm:max-w-xl sm:rounded-3xl"
          >
            <div className="flex items-start justify-between border-b border-slate-100 p-5 sm:p-6">
              <div className="flex items-start gap-3">
                <div className={`flex h-11 w-11 flex-none items-center justify-center rounded-2xl ${pendingPlanIsDowngrade ? "bg-amber-100 text-amber-700" : "bg-violet-100 text-violet-700"}`}>
                  {pendingPlanIsDowngrade ? <CalendarClock size={20} /> : <Zap size={20} />}
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-400">
                    {pendingPlan === "free" ? "Cancelamento" : pendingPlanIsDowngrade ? "Downgrade" : "Upgrade"}
                  </p>
                  <h2 id="plan-change-title" className="mt-1 text-xl font-bold text-slate-950">
                    {pendingPlan === "free"
                      ? "Migrar para o plano Free?"
                      : `Trocar para o plano ${PLANS[pendingPlan].name}?`}
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPendingPlan(null)}
                disabled={upgrading !== null || changingCancellation !== null}
                aria-label="Fechar confirmação"
                className="flex h-10 w-10 flex-none items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-40"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-5 p-5 sm:p-6">
              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 rounded-2xl bg-slate-50 p-4">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Atual</p>
                  <p className="mt-1 font-bold text-slate-800">{PLANS[currentPlan].name}</p>
                  <p className="text-xs text-slate-500">R$ {PLANS[currentPlan].price}/mês</p>
                </div>
                <ArrowRight size={17} className="text-slate-300" />
                <div className="text-right">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Novo</p>
                  <p className="mt-1 font-bold text-slate-800">{PLANS[pendingPlan].name}</p>
                  <p className="text-xs text-slate-500">R$ {PLANS[pendingPlan].price}/mês</p>
                </div>
              </div>

              {pendingPlan === "free" ? (
                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-950">
                  <p className="font-semibold">Nada muda imediatamente</p>
                  <p className="mt-1 text-sm leading-6 text-amber-900/80">
                    Você mantém todos os recursos até <strong>{formatBillingDate(subscription?.currentPeriodEnd)}</strong>.
                    Depois, ficam disponíveis até 2 projetos ativos e 1 membro. Seus dados permanecem salvos.
                  </p>
                </div>
              ) : (
                <div className="rounded-2xl border border-slate-200 p-4">
                  <p className="text-sm font-semibold text-slate-800">Limites do novo plano</p>
                  <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
                    <div className="rounded-xl bg-slate-50 p-3">
                      <p className="text-xs text-slate-400">Projetos</p>
                      <p className="mt-1 font-bold text-slate-800">{formatPlanLimit(PLANS[pendingPlan].limits.projects)}</p>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-3">
                      <p className="text-xs text-slate-400">Membros</p>
                      <p className="mt-1 font-bold text-slate-800">{formatPlanLimit(PLANS[pendingPlan].limits.members)}</p>
                    </div>
                  </div>
                  <p className="mt-3 text-xs leading-5 text-slate-500">
                    O Stripe exibirá o valor proporcional e a data efetiva antes da confirmação final.
                  </p>
                </div>
              )}
            </div>

            <div className="flex flex-col-reverse gap-3 border-t border-slate-100 p-5 sm:flex-row sm:justify-end sm:p-6">
              <button
                type="button"
                onClick={() => setPendingPlan(null)}
                disabled={upgrading !== null || changingCancellation !== null}
                className="min-h-11 rounded-xl border border-slate-200 px-5 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
              >
                Voltar
              </button>
              <button
                type="button"
                onClick={confirmPlanChange}
                disabled={upgrading !== null || changingCancellation !== null}
                className={`flex min-h-11 items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold text-white disabled:opacity-50 ${pendingPlan === "free" ? "bg-red-600 hover:bg-red-700" : "bg-violet-600 hover:bg-violet-700"}`}
              >
                {upgrading !== null || changingCancellation === "schedule" ? (
                  <><Loader2 size={15} className="animate-spin" />Processando...</>
                ) : pendingPlan === "free" ? (
                  "Agendar cancelamento"
                ) : (
                  "Continuar no Stripe"
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
