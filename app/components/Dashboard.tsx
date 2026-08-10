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
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div data-tour="dashboard-overview" className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#0f0f0f]">Dashboard</h1>
          <p className="text-sm text-[#625e58] mt-0.5">{projects.length} projetos cadastrados</p>
        </div>
        <button onClick={() => onNavigate("projetos")}
          className="flex items-center gap-2 bg-[#FF4D00] text-white text-sm font-semibold px-4 py-2.5 rounded-xl hover:bg-[#d94100] transition-colors shadow-sm">
          <FolderOpen size={15} /> Ver Projetos
        </button>
      </div>

      <div data-tour="dashboard-kpis" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map(k => (
          <div key={k.label} className="bg-white rounded-2xl border border-black/10 p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs text-[#514d48] font-semibold">{k.label}</span>
              <div className={`w-8 h-8 ${k.bg} rounded-lg flex items-center justify-center`}>
                <k.icon size={15} className={k.color} />
              </div>
            </div>
            <p className="text-2xl font-bold text-[#0f0f0f]">{k.value}</p>
            <p className="text-xs text-[#69645e] mt-1">{k.sub}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="bg-white rounded-2xl border border-black/10 p-5 xl:col-span-2">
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
                  className="flex items-center gap-4 p-3 rounded-xl hover:bg-violet-50 cursor-pointer transition-colors group">
                  <div className="relative flex-shrink-0">
                    <ArcProgress value={p.progress} />
                    <span className="absolute inset-0 flex items-center justify-center text-xs font-bold text-violet-700">{p.progress}%</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-violet-900 truncate">{p.name}</p>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium flex-shrink-0 ${statusColors[p.status] ?? "bg-slate-100 text-slate-500"}`}>
                        {statusLabel[p.status] ?? p.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">{p.clientName}</p>
                    <div className="h-1.5 bg-violet-100 rounded-full overflow-hidden mt-1.5">
                      <div className="h-full bg-violet-500 rounded-full" style={{ width: `${p.progress}%` }} />
                    </div>
                  </div>
                  <ArrowRight size={14} className="text-violet-300 group-hover:text-violet-500 flex-shrink-0 transition-colors" />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border border-black bg-[#0f0f0f] p-5 text-[#f5f3ef] shadow-[4px_4px_0_#FF4D00]">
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
