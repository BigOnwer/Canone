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
import { planIncludesFeature, type PlanFeature, type PlanKey } from "@/app/lib/plans";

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

export default function DashboardClient({ session }: Props) {
  const [currentPage, setCurrentPage] = useState<Page>("dashboard");
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [accessPlan, setAccessPlan] = useState<PlanKey>("free");
  const [profileName, setProfileName] = useState(session.user?.name ?? null);
  const [profileImage, setProfileImage] = useState(session.user?.image ?? null);

  useEffect(() => {
    let active = true;
    fetch("/api/billing/subscription")
      .then((response) => response.json())
      .then((data) => {
        if (active && data.accessPlan) setAccessPlan(data.accessPlan as PlanKey);
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const navigate = (page: Page, id?: string) => {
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
          <Projects onSelectProject={(id) => navigate("projeto-detalhe", id)} />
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
        {currentPage === "billing" && <BillingClient onBack={() => setCurrentPage("dashboard")} />}
        {currentPage === "configuracoes" && (
          <SettingsClient
            onBack={() => setCurrentPage("dashboard")}
            onNavigateToBilling={() => setCurrentPage("billing")}
            onProfileUpdated={setProfileName}
            onProfileImageUpdated={setProfileImage}
          />
        )}
      </main>
      {planIncludesFeature(accessPlan, "timeTracking") && <TimeTracker />}
      <TutorialSystem
        open={tutorialOpen}
        onOpenChange={setTutorialOpen}
        onNavigate={(page) => navigate(page)}
        userKey={session.user?.id ?? session.user?.email ?? "usuario"}
      />
    </div>
  );
}
