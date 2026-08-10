"use client";
import { useState } from "react";
import Image from "next/image";
import {
  LayoutDashboard, FolderOpen, Clock, Package,
  Users, Settings, ChevronLeft, ChevronRight, Building2, Gauge,
  ClipboardList, LogOut, HelpCircle, CreditCard, MessageSquare, Calculator, BarChart3, LockKeyhole, Sparkles
} from "lucide-react";
import NotificationCenter from "./NotificationCenter";
import {
  PLAN_FEATURE_MINIMUM,
  PLANS,
  planIncludesFeature,
  type PlanFeature,
  type PlanKey,
} from "@/app/lib/plans";

type Page = "dashboard" | "assistente" | "relatorios" | "projetos" | "projeto-detalhe" | "briefing" | "cotacoes" | "horas" | "capacidade" | "fornecedores" | "portal" | "comunicacao" | "orcamento" | "billing" | "configuracoes";

interface SidebarProps {
  currentPage: Page;
  onNavigate: (page: Page, projectId?: string) => void;
  user?: { name?: string | null; email?: string | null; image?: string | null };
  onSignOut?: () => void;
  onOpenTutorial?: () => void;
  accessPlan: PlanKey;
}

const navItems = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "assistente", label: "Assistente IA", icon: Sparkles, feature: "ai" },
  { id: "relatorios", label: "Relatórios", icon: BarChart3, feature: "reports" },
  { id: "projetos", label: "Projetos", icon: FolderOpen },
  { id: "briefing", label: "Briefing", icon: ClipboardList },
  { id: "cotacoes", label: "Cotações", icon: Package, feature: "quotes" },
  { id: "horas", label: "Horas", icon: Clock, feature: "timeTracking" },
  { id: "capacidade", label: "Capacidade", icon: Gauge, feature: "capacity" },
  { id: "fornecedores", label: "Fornecedores", icon: Users, feature: "suppliers" },
  { id: "portal", label: "Portal do Cliente", icon: Building2, feature: "clientPortal" },
  { id: "comunicacao", label: "Comunicação", icon: MessageSquare },
  { id: "orcamento", label: "Orçamento", icon: Calculator },
  { id: "billing", label: "Plano & Billing", icon: CreditCard },
] satisfies Array<{ id: Page; label: string; icon: typeof LayoutDashboard; feature?: PlanFeature }>;

function getInitials(name?: string | null, email?: string | null) {
  if (name) return name.split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase();
  if (email) return email[0].toUpperCase();
  return "?";
}

export default function Sidebar({ currentPage, onNavigate, user, onSignOut, onOpenTutorial, accessPlan }: SidebarProps) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <aside className={`relative z-40 flex flex-col bg-[#0f0f0f] text-[#f5f3ef] border-r border-black transition-all duration-300 ${collapsed ? "w-16" : "w-60"} min-h-screen`}>
      {/* Logo */}
      <div className={`flex items-center gap-3 px-4 py-5 border-b border-white/15 ${collapsed ? "justify-center" : ""}`}>
        <div className="w-8 h-8 bg-[#FF4D00] clip-corner flex items-center justify-center flex-shrink-0">
          <Building2 size={16} className="text-white" />
        </div>
        {!collapsed && (
          <div>
            <span className="font-display font-bold text-[#f5f3ef] text-sm leading-none block">Canonê</span>
            <span className="text-xs text-white/45 font-mono-tech">STUDIO MANAGER</span>
          </div>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 py-4 space-y-0.5 px-2">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = currentPage === item.id || (item.id === "projetos" && currentPage === "projeto-detalhe");
          const locked = item.feature ? !planIncludesFeature(accessPlan, item.feature) : false;
          const requiredPlan = item.feature ? PLAN_FEATURE_MINIMUM[item.feature] : null;
          const requiredPlanName = requiredPlan ? PLANS[requiredPlan].name : null;
          return (
            <button
              key={item.id}
              data-tour={`nav-${item.id}`}
              onClick={() => onNavigate(locked ? "billing" : item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all text-sm font-medium
                ${active
                  ? "bg-[#FF4D00] text-white clip-tag"
                  : "text-white/60 hover:bg-white/10 hover:text-white"
                }
                ${collapsed ? "justify-center" : ""}
              `}
              title={collapsed ? (locked ? `${item.label} · plano ${requiredPlanName}` : item.label) : undefined}
            >
              <Icon size={18} className="flex-shrink-0" />
              {!collapsed && <span>{item.label}</span>}
              {locked && (collapsed ? <LockKeyhole size={11} className="absolute right-1.5" /> : <span className="ml-auto flex items-center gap-1 text-[9px] font-mono-tech tracking-wider text-[#ff8a57]"><LockKeyhole size={10} />{requiredPlanName?.toUpperCase()}</span>)}
            </button>
          );
        })}
      </nav>

      {/* Bottom */}
      <div className="px-2 pb-4 space-y-0.5">
        <NotificationCenter collapsed={collapsed} onNavigate={(page, projectId) => onNavigate(page as Page, projectId)} />

        <button onClick={onOpenTutorial} data-tour="help" className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-white/45 hover:text-white hover:bg-white/10 transition-all ${collapsed ? "justify-center" : ""}`}>
          <HelpCircle size={17} />
          {!collapsed && <span>Ajuda</span>}
        </button>
        <button
          onClick={() => onNavigate("configuracoes")}
          data-tour="nav-configuracoes"
          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-all ${currentPage === "configuracoes" ? "bg-[#FF4D00] text-white clip-tag" : "text-white/45 hover:text-white hover:bg-white/10"} ${collapsed ? "justify-center" : ""}`}
          title={collapsed ? "Configurações" : undefined}
        >
          <Settings size={17} />
          {!collapsed && <span>Configurações</span>}
        </button>

        {/* User + logout */}
        <div className={`flex items-center gap-3 mt-2 px-3 py-2.5 bg-white/5 border border-white/10 clip-corner ${collapsed ? "justify-center" : ""}`}>
          <div className="relative w-7 h-7 overflow-hidden rounded-full bg-[#FF4D00] flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
            {user?.image ? (
              <Image src={user.image} alt="Foto de perfil" fill sizes="28px" className="object-cover" unoptimized />
            ) : getInitials(user?.name, user?.email)}
          </div>
          {!collapsed && (
            <>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-white truncate">{user?.name ?? "Usuário"}</p>
                <p className="text-xs text-white/45 truncate">{user?.email ?? ""}</p>
              </div>
              {onSignOut && (
                <button
                  onClick={onSignOut}
                  title="Sair"
                  className="text-white/45 hover:text-[#FF4D00] transition-colors flex-shrink-0"
                >
                  <LogOut size={14} />
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Collapse toggle */}
      <button
        onClick={() => setCollapsed(!collapsed)}
        className="absolute -right-3 top-20 w-6 h-6 bg-[#f5f3ef] border border-black/15 rounded-full flex items-center justify-center shadow-sm hover:bg-white text-[#0f0f0f] transition-colors z-10"
      >
        {collapsed ? <ChevronRight size={12} /> : <ChevronLeft size={12} />}
      </button>
    </aside>
  );
}
