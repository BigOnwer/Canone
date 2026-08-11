"use client";
import { useEffect, useState } from "react";
import { api, type DashboardStats, type Project } from "../lib/api-client";
import { TrendingUp, Clock, FolderOpen, AlertCircle, ArrowRight, CheckCircle2, Timer, Loader2 } from "lucide-react";

const statusColors: Record<string, string> = {
  BRIEFING: "bg-slate-100 text-slate-600",
  CONCEITO: "bg-amber-100 text-amber-700",
  ANTEPROJETO: "bg-blue-100 text-blue-700",
  EXECUTIVO: "bg-violet-100 text-violet-700",
  OBRA: "bg-orange-100 text-orange-700",
  ENTREGUE: "bg-green-100 text-green-700",
  PAUSADO: "bg-slate-100 text-slate-500",
  CANCELADO: "bg-red-100 text-red-500",
};

const statusLabel: Record<string, string> = {
  BRIEFING: "Briefing", CONCEITO: "Conceito", ANTEPROJETO: "Anteprojeto",
  EXECUTIVO: "Executivo", OBRA: "Em Obra", ENTREGUE: "Entregue",
  PAUSADO: "Pausado", CANCELADO: "Cancelado",
};

function ArcProgress({ value, size = 56 }: { value: number; size?: number }) {
  const r = 20;
  const cx = size / 2;
  const cy = size / 2;
  const circ = 2 * Math.PI * r;
  const arc = (value / 100) * circ;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="#EDE9FE" strokeWidth="4" />
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="#7C3AED" strokeWidth="4"
        strokeDasharray={`${arc} ${circ}`} strokeLinecap="round"
        style={{ transition: "stroke-dasharray 0.6s ease" }} />
    </svg>
  );
}

interface Props {
  onNavigate: (page: string, id?: string) => void;
  canUseTimeTracking: boolean;
}

export default function Dashboard({ onNavigate, canUseTimeTracking }: Props) {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api.dashboard.get()
      .then(({ stats, projects }) => { setStats(stats); setProjects(projects); })
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return (
    <div className="flex items-center justify-center h-96">
      <Loader2 size={28} className="animate-spin text-violet-400" />
    </div>
  );

  if (error) return (
    <div className="p-6 text-center">
      <p className="text-red-500 text-sm">{error}</p>
      <button onClick={() => window.location.reload()} className="mt-3 text-xs text-violet-500 underline">Tentar novamente</button>
    </div>
  );

  const kpis = [
    { label: "Receita em Projetos", value: `R$ ${((stats?.totalBudget ?? 0) / 1000).toFixed(0)}k`, sub: `${stats?.totalSpent ? Math.round((stats.totalSpent / stats.totalBudget) * 100) : 0}% executado`, icon: TrendingUp, color: "text-violet-600", bg: "bg-violet-50" },
    {
      label: "Horas (7 dias)",
      value: canUseTimeTracking ? `${stats?.totalHours ?? 0}h` : "Plano Pro",
      sub: canUseTimeTracking ? `${stats?.billableHours ?? 0}h faturáveis` : "Faça upgrade para acompanhar",
      icon: Clock,
      color: "text-blue-600",
      bg: "bg-blue-50",
    },
    { label: "Projetos Ativos", value: String(stats?.activeProjects ?? 0), sub: "em andamento", icon: FolderOpen, color: "text-emerald-600", bg: "bg-emerald-50" },
    { label: "Aprovações Pendentes", value: String(stats?.pendingApprovals ?? 0), sub: "aguardando cliente", icon: AlertCircle, color: "text-amber-600", bg: "bg-amber-50" },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-4 p-4 sm:space-y-6 sm:p-6">
      <div data-tour="dashboard-overview" className="flex items-end justify-between gap-4">
        <div>
          <p className="font-mono-tech text-[9px] tracking-[0.18em] text-[#FF4D00]">VISÃO GERAL DO ESTÚDIO</p>
          <h1 className="mt-1 font-display text-2xl font-bold text-[#0f0f0f] sm:text-3xl">Dashboard</h1>
          <p className="mt-1 text-xs text-[#625e58] sm:text-sm">{projects.length} {projects.length === 1 ? "projeto cadastrado" : "projetos cadastrados"}</p>
        </div>
        <button onClick={() => onNavigate("projetos")}
          className="flex min-h-11 flex-none items-center gap-2 rounded-xl bg-[#FF4D00] px-3.5 text-xs font-bold text-white shadow-sm transition-colors hover:bg-[#d94100] sm:px-4 sm:text-sm">
          <FolderOpen size={16} /> Projetos
        </button>
      </div>

      <div data-tour="dashboard-kpis" className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {kpis.map(k => (
          <div key={k.label} className="min-w-0 rounded-2xl border border-black/10 bg-white p-3.5 shadow-sm sm:p-5">
            <div className="mb-3 flex items-start justify-between gap-2">
              <span className="min-w-0 text-[11px] font-semibold leading-4 text-[#514d48] sm:text-xs">{k.label}</span>
              <div className={`flex h-8 w-8 flex-none items-center justify-center rounded-lg ${k.bg}`}>
                <k.icon size={15} className={k.color} />
              </div>
            </div>
            <p className="truncate font-display text-xl font-bold text-[#0f0f0f] sm:text-2xl">{k.value}</p>
            <p className="mt-1 line-clamp-2 text-[10px] leading-4 text-[#69645e] sm:text-xs">{k.sub}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="rounded-2xl border border-black/10 bg-white p-4 sm:p-5 xl:col-span-2">
          <div className="flex items-center justify-between mb-5">
            <h2 className="font-bold text-violet-900">Projetos Recentes</h2>
            <button onClick={() => onNavigate("projetos")} className="text-xs text-violet-500 hover:text-violet-700 flex items-center gap-1 font-medium">
              Ver todos <ArrowRight size={12} />
            </button>
          </div>
          {projects.length === 0 ? (
            <div className="text-center py-10">
              <FolderOpen size={32} className="text-violet-200 mx-auto mb-3" />
              <p className="text-slate-400 text-sm">Nenhum projeto ainda</p>
              <button onClick={() => onNavigate("projetos")} className="mt-3 text-xs text-violet-500 font-semibold hover:underline">Criar primeiro projeto →</button>
            </div>
          ) : (
            <div className="space-y-3">
              {projects.map(p => (
                <div key={p.id} onClick={() => onNavigate("projeto-detalhe", p.id)}
                  role="button" tabIndex={0} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") onNavigate("projeto-detalhe", p.id); }}
                  className="group flex cursor-pointer items-center gap-3 rounded-xl border border-transparent p-2.5 transition-colors hover:border-black/5 hover:bg-violet-50 sm:gap-4 sm:p-3">
                  <div className="relative flex-shrink-0">
                    <ArcProgress value={p.progress} size={52} />
                    <span className="absolute inset-0 flex items-center justify-center text-xs font-bold text-violet-700">{p.progress}%</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex min-w-0 items-center gap-2">
                      <p className="text-sm font-semibold text-violet-900 truncate">{p.name}</p>
                      <span className={`hidden flex-shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium sm:inline ${statusColors[p.status] ?? "bg-slate-100 text-slate-500"}`}>
                        {statusLabel[p.status] ?? p.status}
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center justify-between gap-2"><p className="truncate text-xs text-slate-400">{p.clientName}</p><span className={`flex-shrink-0 text-[9px] font-semibold sm:hidden ${p.status === "CANCELADO" ? "text-red-500" : "text-[#d93f00]"}`}>{statusLabel[p.status] ?? p.status}</span></div>
                    <div className="h-1.5 bg-violet-100 rounded-full overflow-hidden mt-1.5">
                      <div className="h-full bg-violet-500 rounded-full" style={{ width: `${p.progress}%` }} />
                    </div>
                  </div>
                  <ArrowRight size={14} className="hidden flex-shrink-0 text-violet-300 transition-colors group-hover:text-violet-500 sm:block" />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border border-black bg-[#0f0f0f] p-5 text-[#f5f3ef] shadow-[3px_3px_0_#FF4D00] sm:shadow-[4px_4px_0_#FF4D00]">
            <div className="flex items-center gap-2 mb-3">
              <CheckCircle2 size={16} className="text-[#FF4D00]" />
              <span className="font-bold text-sm text-white">Aprovações Pendentes</span>
            </div>
            <p className="text-3xl font-bold text-white">{stats?.pendingApprovals ?? 0}</p>
            <p className="text-xs mt-1 mb-3 text-white/70">etapas aguardando aprovação</p>
            {(stats?.pendingApprovals ?? 0) === 0 && (
              <p className="rounded-lg border border-white/10 bg-white/10 px-3 py-2 text-xs text-white">✓ Tudo em dia!</p>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-violet-100 p-5">
            <div className="flex items-center gap-2 mb-3">
              <Timer size={15} className="text-violet-400" />
              <span className="font-bold text-sm text-violet-900">Resumo Financeiro</span>
            </div>
            <div className="space-y-2.5">
              {[
                { label: "Total orçado", value: `R$ ${((stats?.totalBudget ?? 0) / 1000).toFixed(0)}k` },
                { label: "Executado", value: `R$ ${((stats?.totalSpent ?? 0) / 1000).toFixed(0)}k` },
                { label: "Horas faturáveis", value: canUseTimeTracking ? `${stats?.billableHours ?? 0}h` : "Plano Pro" },
              ].map(item => (
                <div key={item.label} className="flex items-center justify-between text-sm">
                  <span className="text-slate-400">{item.label}</span>
                  <span className="font-bold text-violet-900">{item.value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
