"use client";
import { useState } from "react";
import Image from "next/image";
import {
  LayoutDashboard, FolderOpen, Clock, Package,
  Users, Settings, ChevronLeft, ChevronRight, Building2, Gauge,
  ClipboardList, LogOut, HelpCircle, CreditCard, MessageSquare, Calculator, BarChart3, LockKeyhole, Sparkles,
  Menu, X,
} from "lucide-react";
import NotificationCenter from "./NotificationCenter";
import BrandLogo from "./BrandLogo";
import {
  FREE_TEST_MODE,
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

const visibleNavItems = FREE_TEST_MODE
  ? navItems.filter((item) => item.id !== "billing")
  : navItems;

const mobileNavIds: Page[] = ["dashboard", "projetos", "cotacoes", "comunicacao"];

function getInitials(name?: string | null, email?: string | null) {
  if (name) return name.split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase();
  if (email) return email[0].toUpperCase();
  return "?";
}

export default function Sidebar({ currentPage, onNavigate, user, onSignOut, onOpenTutorial, accessPlan }: SidebarProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const currentLabel = currentPage === "projeto-detalhe"
    ? "Detalhes do projeto"
    : visibleNavItems.find((item) => item.id === currentPage)?.label ?? "Painel";

  const navigate = (page: Page) => {
    onNavigate(page);
    setMobileMenuOpen(false);
  };

  const renderNavItem = (item: (typeof navItems)[number], compact = false) => {
    const Icon = item.icon;
    const active = currentPage === item.id || (item.id === "projetos" && currentPage === "projeto-detalhe");
    const locked = item.feature ? !planIncludesFeature(accessPlan, item.feature) : false;
    const requiredPlan = item.feature ? PLAN_FEATURE_MINIMUM[item.feature] : null;
    const requiredPlanName = requiredPlan ? PLANS[requiredPlan].name : null;

    return (
      <button
        key={item.id}
        data-tour={`nav-${item.id}`}
        onClick={() => navigate(locked ? "billing" : item.id)}
        aria-current={active ? "page" : undefined}
        className={`relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all
          ${active ? "bg-[#FF4D00] text-white clip-tag" : "text-white/60 hover:bg-white/10 hover:text-white"}
          ${compact ? "justify-center" : ""}`}
        title={compact ? (locked ? `${item.label} · plano ${requiredPlanName}` : item.label) : undefined}
      >
        <Icon size={18} className="flex-shrink-0" />
        {!compact && <span>{item.label}</span>}
        {locked && (compact
          ? <LockKeyhole size={11} className="absolute right-1.5" />
          : <span className="ml-auto flex items-center gap-1 text-[9px] font-mono-tech tracking-wider text-[#ff8a57]"><LockKeyhole size={10} />{requiredPlanName?.toUpperCase()}</span>
        )}
      </button>
    );
  };

  return (
    <>
      <aside className={`relative z-40 hidden min-h-screen flex-col border-r border-black bg-[#0f0f0f] text-[#f5f3ef] transition-all duration-300 lg:flex ${collapsed ? "w-16" : "w-60"}`}>
      {/* Logo */}
      <div className={`flex items-center gap-3 px-4 py-5 border-b border-white/15 ${collapsed ? "justify-center" : ""}`}>
        <BrandLogo size={32} className="h-8 w-8 flex-shrink-0 bg-white" />
        {!collapsed && (
          <div>
            <span className="font-display font-bold text-[#f5f3ef] text-sm leading-none block">Canonê</span>
            <span className="text-xs text-white/45 font-mono-tech">STUDIO MANAGER</span>
          </div>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 py-4 space-y-0.5 px-2">
        {visibleNavItems.map((item) => renderNavItem(item, collapsed))}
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
        aria-label={collapsed ? "Expandir navegação" : "Recolher navegação"}
        className="absolute -right-3 top-20 w-6 h-6 bg-[#f5f3ef] border border-black/15 rounded-full flex items-center justify-center shadow-sm hover:bg-white text-[#0f0f0f] transition-colors z-10"
      >
        {collapsed ? <ChevronRight size={12} /> : <ChevronLeft size={12} />}
      </button>
      </aside>

      <header className="fixed inset-x-0 top-0 z-40 flex h-16 items-center justify-between border-b border-white/10 bg-[#0f0f0f]/95 px-4 text-white backdrop-blur-lg lg:hidden">
        <button onClick={() => navigate("dashboard")} className="flex min-w-0 items-center gap-3 text-left" aria-label="Ir para o dashboard">
          <BrandLogo size={34} className="h-[34px] w-[34px] flex-none bg-white" />
          <div className="min-w-0">
            <p className="truncate font-display text-sm font-bold">Canonê</p>
            <p className="truncate text-[10px] uppercase tracking-[0.16em] text-white/45">{currentLabel}</p>
          </div>
        </button>
        <button
          onClick={() => setMobileMenuOpen(true)}
          className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-white"
          aria-label="Abrir menu"
          aria-expanded={mobileMenuOpen}
        >
          <Menu size={21} />
        </button>
      </header>

      <nav
        aria-label="Navegação principal"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-white/10 bg-[#0f0f0f]/95 px-1 pb-[max(0.35rem,env(safe-area-inset-bottom))] pt-1.5 text-white backdrop-blur-lg lg:hidden"
      >
        {mobileNavIds.map((id) => {
          const item = visibleNavItems.find((entry) => entry.id === id)!;
          const Icon = item.icon;
          const mobileLabel = item.id === "comunicacao" ? "Mensagens" : item.label;
          const active = currentPage === item.id || (item.id === "projetos" && currentPage === "projeto-detalhe");
          const locked = item.feature ? !planIncludesFeature(accessPlan, item.feature) : false;
          return (
            <button
              key={item.id}
              onClick={() => navigate(locked ? "billing" : item.id)}
              aria-current={active ? "page" : undefined}
              className={`relative flex min-h-14 flex-col items-center justify-center gap-1 rounded-lg px-1 text-[10px] font-semibold transition-colors ${active ? "text-[#ff8a57]" : "text-white/50"}`}
            >
              <Icon size={19} strokeWidth={active ? 2.5 : 2} />
              <span className="max-w-full truncate">{mobileLabel}</span>
              {locked && <LockKeyhole size={9} className="absolute right-2 top-1.5 text-[#ff8a57]" />}
            </button>
          );
        })}
        <button onClick={() => setMobileMenuOpen(true)} className="flex min-h-14 flex-col items-center justify-center gap-1 rounded-lg px-1 text-[10px] font-semibold text-white/50">
          <Menu size={19} />
          <span>Menu</span>
        </button>
      </nav>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu de navegação">
          <button className="absolute inset-0 bg-black/55 backdrop-blur-sm" onClick={() => setMobileMenuOpen(false)} aria-label="Fechar menu" />
          <div className="absolute inset-y-0 right-0 flex w-[min(88vw,360px)] flex-col overflow-hidden bg-[#0f0f0f] text-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
              <div className="flex min-w-0 items-center gap-3">
                <div className="relative h-10 w-10 flex-none overflow-hidden rounded-full bg-[#FF4D00] text-sm font-bold">
                  {user?.image
                    ? <Image src={user.image} alt="Foto de perfil" fill sizes="40px" className="object-cover" unoptimized />
                    : <span className="flex h-full w-full items-center justify-center">{getInitials(user?.name, user?.email)}</span>}
                </div>
                <div className="min-w-0"><p className="truncate text-sm font-bold">{user?.name ?? "Usuário"}</p><p className="truncate text-xs text-white/45">{user?.email}</p></div>
              </div>
              <button onClick={() => setMobileMenuOpen(false)} className="flex h-11 w-11 flex-none items-center justify-center rounded-xl bg-white/5" aria-label="Fechar menu"><X size={20} /></button>
            </div>

            <div className="scrollbar-hide flex-1 overflow-y-auto px-3 py-4">
              <p className="px-3 pb-2 font-mono-tech text-[9px] tracking-[0.18em] text-white/35">ÁREAS DO ESTÚDIO</p>
              <div className="space-y-1">{visibleNavItems.map((item) => renderNavItem(item))}</div>
              <div className="mt-4 border-t border-white/10 pt-3">
                <NotificationCenter collapsed={false} onNavigate={(page, projectId) => { onNavigate(page as Page, projectId); setMobileMenuOpen(false); }} />
                <button onClick={() => { onOpenTutorial?.(); setMobileMenuOpen(false); }} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-white/55 hover:bg-white/10 hover:text-white"><HelpCircle size={17} />Ajuda</button>
                <button onClick={() => navigate("configuracoes")} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm ${currentPage === "configuracoes" ? "bg-[#FF4D00] text-white" : "text-white/55 hover:bg-white/10 hover:text-white"}`}><Settings size={17} />Configurações</button>
              </div>
            </div>

            {onSignOut && <div className="border-t border-white/10 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"><button onClick={onSignOut} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-white/10 text-sm font-semibold text-white/65"><LogOut size={16} />Sair da conta</button></div>}
          </div>
        </div>
      )}
    </>
  );
}
