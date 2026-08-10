"use client";
import { useEffect, useState } from "react";
import { Plus, FileText, Sparkles, Loader2, Trash2 } from "lucide-react";
import BudgetDialog from "./BudgetDialog";

const FMT = (v: number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(v);

const STATUS_CFG: Record<string, { label: string; color: string }> = {
  draft:    { label: "Rascunho",  color: "bg-slate-100 text-slate-500" },
  sent:     { label: "Enviada",   color: "bg-blue-100 text-blue-700" },
  accepted: { label: "Aceita",    color: "bg-green-100 text-green-700" },
  rejected: { label: "Recusada",  color: "bg-red-100 text-red-600" },
};

interface Proposal {
  id: string;
  title: string;
  status: string;
  total: number;
  totalHours: number;
  area?: number | null;
  discount: number;
  estimatedCost: number;
  aiGenerated: boolean;
  createdAt: string;
  project?: { name?: string; clientName?: string } | null;
}

export default function BudgetPage({
  canUseAI,
  onNavigateToBilling,
}: {
  canUseAI: boolean;
  onNavigateToBilling: () => void;
}) {
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [loading, setLoading] = useState(true);
  const [showDialog, setShowDialog] = useState(false);

  const load = () => {
    fetch("/api/budget")
      .then(r => r.json())
      .then((data: unknown) => setProposals(Array.isArray(data) ? data as Proposal[] : []))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const updateStatus = async (id: string, status: string) => {
    await fetch(`/api/budget/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) });
    setProposals(p => p.map(x => x.id === id ? { ...x, status } : x));
  };

  const deleteProposal = async (id: string) => {
    if (!confirm("Excluir esta proposta?")) return;
    await fetch(`/api/budget/${id}`, { method: "DELETE" });
    setProposals(p => p.filter(x => x.id !== id));
  };

  if (loading) return <div className="flex items-center justify-center h-96"><Loader2 size={28} className="animate-spin text-violet-400" /></div>;

  return (
    <div className="p-6 max-w-5xl mx-auto">
      {showDialog && (
        <BudgetDialog
          onClose={() => { setShowDialog(false); load(); }}
          initialProjectId={undefined}
          canUseAI={canUseAI}
          onUpgrade={onNavigateToBilling}
        />
      )}

      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-violet-900">Orçamentos & Propostas</h1>
          <p className="text-slate-400 text-sm mt-0.5">Crie e gerencie propostas comerciais profissionais</p>
        </div>
        <button onClick={() => setShowDialog(true)}
          className="flex items-center gap-2 bg-violet-600 text-white text-sm font-semibold px-4 py-2.5 rounded-xl hover:bg-violet-700 shadow-sm">
          <Plus size={15} /> Nova proposta
        </button>
      </div>

      {/* Stats */}
      {proposals.length > 0 && (
        <div className="grid grid-cols-4 gap-4 mb-6">
          {[
            { label: "Total de propostas", value: proposals.length },
            { label: "Aceitas", value: proposals.filter(p => p.status === "accepted").length, color: "text-green-600" },
            { label: "Enviadas", value: proposals.filter(p => p.status === "sent").length, color: "text-blue-600" },
            { label: "Valor total (aceitas)", value: FMT(proposals.filter(p => p.status === "accepted").reduce((s, p) => s + p.total, 0)), isValue: true },
          ].map((stat, i) => (
            <div key={i} className="bg-white rounded-2xl border border-violet-100 p-4">
              <p className="text-xs text-slate-400 mb-1">{stat.label}</p>
              <p className={`text-xl font-bold ${stat.color ?? "text-violet-900"}`}>{stat.value}</p>
            </div>
          ))}
        </div>
      )}

      {/* Proposals list */}
      {proposals.length === 0 ? (
        <div className="text-center py-20 bg-white rounded-2xl border border-violet-100">
          <FileText size={48} className="text-violet-200 mx-auto mb-4" />
          <h3 className="font-bold text-slate-700 mb-2">Nenhuma proposta ainda</h3>
          <p className="text-slate-400 text-sm mb-6">Crie sua primeira proposta de honorários com nossa calculadora</p>
          <button onClick={() => setShowDialog(true)}
            className="inline-flex items-center gap-2 bg-violet-600 text-white text-sm font-semibold px-5 py-2.5 rounded-xl hover:bg-violet-700">
            <Plus size={14} /> Criar primeira proposta
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {proposals.map(prop => {
            const st = STATUS_CFG[prop.status] ?? STATUS_CFG.draft;
            const margin = prop.estimatedCost > 0 && prop.total > 0
              ? Math.round(((prop.total - prop.estimatedCost) / prop.total) * 100)
              : null;

            return (
              <div key={prop.id} className="bg-white rounded-2xl border border-violet-100 p-5 hover:border-violet-200 transition-all">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2.5 mb-1">
                      <h3 className="font-bold text-violet-900 truncate">{prop.title}</h3>
                      <span className={`text-xs font-semibold px-2.5 py-1 rounded-full flex-shrink-0 ${st.color}`}>{st.label}</span>
                      {prop.aiGenerated && <Sparkles size={13} className="text-violet-400 flex-shrink-0" />}
                    </div>
                    <p className="text-sm text-slate-400">
                      {prop.project?.name} · {prop.project?.clientName}
                    </p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {new Date(prop.createdAt).toLocaleDateString("pt-BR")}
                      {prop.totalHours > 0 && ` · ${prop.totalHours}h`}
                      {prop.area && ` · ${prop.area}m²`}
                      {margin !== null && (
                        <span className={`ml-1.5 font-medium ${margin >= 20 ? "text-green-600" : margin >= 10 ? "text-amber-500" : "text-red-500"}`}>
                          · Margem: {margin}%
                        </span>
                      )}
                    </p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="text-2xl font-black text-violet-700">{FMT(prop.total)}</p>
                    {prop.discount > 0 && <p className="text-xs text-green-600">{prop.discount}% desc.</p>}
                  </div>
                </div>

                {/* Status actions + controls */}
                <div className="flex items-center gap-2 mt-4 pt-4 border-t border-violet-50">
                  <div className="flex gap-1.5 flex-wrap">
                    {["draft", "sent", "accepted", "rejected"].map(s => (
                      <button key={s} onClick={() => updateStatus(prop.id, s)}
                        className={`text-xs px-2.5 py-1.5 rounded-lg font-medium border transition-all ${prop.status === s ? STATUS_CFG[s].color + " border-transparent" : "border-slate-200 text-slate-400 hover:border-violet-300 hover:text-slate-600"}`}>
                        {STATUS_CFG[s].label}
                      </button>
                    ))}
                  </div>
                  <div className="flex-1" />
                  <button
                    onClick={() => setShowDialog(true)}
                    className="flex items-center gap-1.5 text-xs text-violet-500 hover:text-violet-700 font-semibold px-3 py-1.5 border border-violet-200 rounded-xl hover:bg-violet-50">
                    <Plus size={12} /> Duplicar
                  </button>
                  <button onClick={() => deleteProposal(prop.id)}
                    className="text-xs text-red-400 hover:text-red-600 px-3 py-1.5 border border-red-100 rounded-xl hover:bg-red-50">
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
