"use client";

import { useEffect, useState } from "react";
import { Session } from "next-auth";
import { signOut } from "next-auth/react";
import Sidebar from "@/app/components/Sidebar";
import Dashboard from "@/app/components/Dashboard";
import Projects from "@/app/components/Projects";
import ProjectDetail from "@/app/components/ProjectDetail";
import Briefing from "@/app/components/Briefing";
import Quotes from "@/app/components/Quotes";
import Suppliers from "@/app/components/Suppliers";
import Capacity from "@/app/components/Capacity";
import Hours from "@/app/components/Hours";
import ClientPortal from "@/app/components/ClientPortal";
import BillingClient from "./billing/BillingClient";
import Communication from "@/app/components/Communication";
import BudgetPage from "@/app/components/BudgetPage";
import TimeTracker from "@/app/components/TimeTracker";
import ExecutiveReport from "@/app/components/ExecutiveReport";
import SettingsClient from "./configuracoes/SettingsClient";
import TutorialSystem from "@/app/components/TutorialSystem";
import AIAssistant from "@/app/components/AIAssistant";
import {
  FREE_TEST_MODE,
  TEST_ACCESS_PLAN,
  planIncludesFeature,
  type PlanFeature,
  type PlanKey,
} from "@/app/lib/plans";
import { CreditCard, ShieldAlert, Star } from "lucide-react";

type Page = "dashboard" | "assistente" | "relatorios" | "projetos" | "projeto-detalhe" | "briefing" | "cotacoes" | "horas" | "capacidade" | "fornecedores" | "portal" | "comunicacao" | "orcamento" | "billing" | "configuracoes";

const PAGE_FEATURES: Partial<Record<Page, PlanFeature>> = {
  assistente: "ai",
  relatorios: "reports",
  cotacoes: "quotes",
  horas: "timeTracking",
  capacidade: "capacity",
  fornecedores: "suppliers",
  portal: "clientPortal",
};

interface Props {
  session: Session;
}

type BillingState = {
  paymentPaused: boolean;
  subscriptionStatus: string;
  priorityLimit: number;
  activeProjectCount: number;
  selectedPriorityCount: number;
  selectionRequired: boolean;
};

export default function DashboardClient({ session }: Props) {
  const [currentPage, setCurrentPage] = useState<Page>("dashboard");
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [accessPlan, setAccessPlan] = useState<PlanKey>(FREE_TEST_MODE ? TEST_ACCESS_PLAN : "free");
  const [billingState, setBillingState] = useState<BillingState | null>(null);
  const [canManageBilling, setCanManageBilling] = useState(false);
  const [profileName, setProfileName] = useState(session.user?.name ?? null);
  const [profileImage, setProfileImage] = useState(session.user?.image ?? null);

  useEffect(() => {
    let active = true;
    fetch("/api/billing/subscription")
      .then((response) => response.json())
      .then((data) => {
        if (!active) return;
        if (data.accessPlan) setAccessPlan(data.accessPlan as PlanKey);
        if (data.billingState) setBillingState(data.billingState as BillingState);
        setCanManageBilling(data.canManageBilling === true);
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const navigate = (page: Page, id?: string) => {
    if (FREE_TEST_MODE && page === "billing") {
      setCurrentPage("dashboard");
      return;
    }
    const feature = PAGE_FEATURES[page];
    if (feature && !planIncludesFeature(accessPlan, feature)) {
      setCurrentPage("billing");
      return;
    }
    if (id) setSelectedProjectId(id);
    setCurrentPage(page);
  };

  return (
    <div className="dashboard-root flex min-h-screen bg-[#f5f3ef] text-[#0f0f0f] lg:h-screen lg:overflow-hidden">
      <Sidebar
        currentPage={currentPage}
        onNavigate={(page, id) => navigate(page as Page, id)}
        user={{ ...session.user, name: profileName, image: profileImage }}
        onSignOut={() => signOut({ callbackUrl: "/login" })}
        onOpenTutorial={() => setTutorialOpen(true)}
        accessPlan={accessPlan}
      />
      <main className="min-h-screen min-w-0 flex-1 overflow-x-hidden overflow-y-auto pb-20 pt-16 blueprint-grid-fine lg:pb-0 lg:pt-0">
        {!FREE_TEST_MODE && billingState?.paymentPaused && currentPage !== "projetos" && currentPage !== "billing" && (
          <div className="mx-auto mt-4 max-w-7xl px-4 sm:mt-6 sm:px-6">
            <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950 shadow-sm">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-start gap-3">
                  <div className="flex h-10 w-10 flex-none items-center justify-center rounded-xl border border-amber-200 bg-white text-amber-700">
                    <ShieldAlert size={19} />
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold">Plano pausado: pagamento pendente</p>
                    <p className="mt-0.5 text-sm leading-5 text-amber-800">
                      Recursos pagos foram suspensos. Escolha os projetos que continuarão ativos no limite do plano gratuito.
                    </p>
                    <p className="mt-1 flex items-center gap-1.5 text-xs font-bold text-amber-800">
                      <Star size={12} className="fill-amber-400 text-amber-500" />
                      {billingState.selectedPriorityCount}/{billingState.priorityLimit} prioridades selecionadas
                    </p>
                  </div>
                </div>
                <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
                  <button
                    type="button"
                    onClick={() => setCurrentPage("projetos")}
                    className="min-h-11 rounded-xl border border-amber-300 bg-white px-4 text-sm font-semibold text-amber-900 hover:bg-amber-100"
                  >
                    Escolher prioridades
                  </button>
                  <button
                    type="button"
                    onClick={() => setCurrentPage("billing")}
                    className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-amber-900 px-4 text-sm font-semibold text-white hover:bg-amber-950"
                  >
                    <CreditCard size={15} /> {canManageBilling ? "Regularizar pagamento" : "Ver assinatura"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
        {currentPage === "dashboard" && (
          <Dashboard
            onNavigate={(page, id) => navigate(page as Page, id)}
            canUseTimeTracking={planIncludesFeature(accessPlan, "timeTracking")}
          />
        )}
        {currentPage === "assistente" && (
          <AIAssistant onNavigateToBudget={() => setCurrentPage("orcamento")} />
        )}
        {currentPage === "relatorios" && <ExecutiveReport />}
        {currentPage === "projetos" && (
          <Projects
            onSelectProject={(id) => navigate("projeto-detalhe", id)}
            billingState={billingState}
            canManageBilling={canManageBilling}
            onNavigateBilling={() => setCurrentPage("billing")}
            onPrioritiesUpdated={(selectedPriorityCount) => {
              setBillingState((current) => current
                ? {
                    ...current,
                    selectedPriorityCount,
                    selectionRequired: current.activeProjectCount > 0 && selectedPriorityCount === 0,
                  }
                : current);
            }}
          />
        )}
        {currentPage === "projeto-detalhe" && selectedProjectId && (
          <ProjectDetail projectId={selectedProjectId} accessPlan={accessPlan} onBack={() => setCurrentPage("projetos")} />
        )}
        {currentPage === "briefing" && <Briefing />}
        {currentPage === "cotacoes" && <Quotes />}
        {currentPage === "horas" && <Hours />}
        {currentPage === "capacidade" && <Capacity />}
        {currentPage === "fornecedores" && <Suppliers />}
        {currentPage === "portal" && <ClientPortal />}
        {currentPage === "comunicacao" && <Communication />}
        {currentPage === "orcamento" && (
          <BudgetPage
            canUseAI={planIncludesFeature(accessPlan, "ai")}
            onNavigateToBilling={() => setCurrentPage("billing")}
          />
        )}
        {!FREE_TEST_MODE && currentPage === "billing" && <BillingClient onBack={() => setCurrentPage("dashboard")} />}
        {currentPage === "configuracoes" && (
          <SettingsClient
            onBack={() => setCurrentPage("dashboard")}
            onNavigateToBilling={() => setCurrentPage("billing")}
            onProfileUpdated={setProfileName}
            onProfileImageUpdated={setProfileImage}
          />
        )}
      </main>
      {planIncludesFeature(accessPlan, "timeTracking") && (
        <TimeTracker
          hidden={currentPage === "assistente" || currentPage === "billing"}
          paused={currentPage === "billing"}
        />
      )}
      <TutorialSystem
        open={tutorialOpen}
        onOpenChange={setTutorialOpen}
        onNavigate={(page) => navigate(page)}
        userKey={session.user?.id ?? session.user?.email ?? "usuario"}
      />
    </div>
  );
}
