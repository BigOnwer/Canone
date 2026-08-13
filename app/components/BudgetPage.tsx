"use client";
import { useEffect, useState } from "react";
import { Copy, Eye, FileText, Loader2, Pencil, Plus, Sparkles, Trash2 } from "lucide-react";
import BudgetDialog, {
  type BudgetDialogMode,
  type EditableBudgetProposal,
} from "./BudgetDialog";

const FMT = (v: number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(v);

const STATUS_CFG: Record<string, { label: string; color: string }> = {
  draft:    { label: "Rascunho",  color: "bg-slate-100 text-slate-500" },
  sent:     { label: "Enviada",   color: "bg-blue-100 text-blue-700" },
  accepted: { label: "Aceita",    color: "bg-green-100 text-green-700" },
  rejected: { label: "Recusada",  color: "bg-red-100 text-red-600" },
};

interface Proposal extends EditableBudgetProposal {
  status: string;
  total: number;
  totalHours: number;
  project?: { name?: string; clientName?: string } | null;
}

type DialogState = {
  mode: BudgetDialogMode;
  proposal?: Proposal;
};

export default function BudgetPage({
  canUseAI,
  onNavigateToBilling,
}: {
  canUseAI: boolean;
  onNavigateToBilling: () => void;
}) {
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialog, setDialog] = useState<DialogState | null>(null);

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
    <div className="p-4 sm:p-6 max-w-5xl mx-auto">
      {dialog && (
        <BudgetDialog
          onClose={() => { setDialog(null); load(); }}
          initialProjectId={undefined}
          canUseAI={canUseAI}
          onUpgrade={onNavigateToBilling}
          mode={dialog.mode}
          proposal={dialog.proposal}
          onSaved={load}
        />
      )}

      {/* Header */}
      <div className="flex items-start justify-between gap-3 mb-6">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-violet-900">Orçamentos & Propostas</h1>
          <p className="text-slate-400 text-sm mt-0.5">Crie e gerencie propostas comerciais profissionais</p>
        </div>
        <button onClick={() => setDialog({ mode: "create" })}
          className="min-h-11 flex flex-shrink-0 items-center gap-2 bg-violet-600 text-white text-sm font-semibold px-3 sm:px-4 py-2.5 rounded-xl hover:bg-violet-700 shadow-sm">
          <Plus size={15} /> <span className="hidden sm:inline">Nova </span>proposta
        </button>
      </div>

      {/* Stats */}
      {proposals.length > 0 && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6">
          {[
            { label: "Total de propostas", value: proposals.length },
            { label: "Aceitas", value: proposals.filter(p => p.status === "accepted").length, color: "text-green-600" },
            { label: "Enviadas", value: proposals.filter(p => p.status === "sent").length, color: "text-blue-600" },
            { label: "Valor total (aceitas)", value: FMT(proposals.filter(p => p.status === "accepted").reduce((s, p) => s + p.total, 0)), isValue: true },
          ].map((stat, i) => (
            <div key={i} className="bg-white rounded-2xl border border-violet-100 p-3 sm:p-4 min-w-0">
              <p className="text-xs text-slate-400 mb-1">{stat.label}</p>
              <p className={`text-lg sm:text-xl font-bold break-words ${stat.color ?? "text-violet-900"}`}>{stat.value}</p>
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
          <button onClick={() => setDialog({ mode: "create" })}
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
              <div key={prop.id} className="bg-white rounded-2xl border border-violet-100 p-4 sm:p-5 hover:border-violet-200 transition-all">
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 sm:gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2.5 mb-1 min-w-0">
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
                  <div className="text-left sm:text-right flex-shrink-0">
                    <p className="text-xl sm:text-2xl font-black text-violet-700 break-words">{FMT(prop.total)}</p>
                    {prop.discount > 0 && <p className="text-xs text-green-600">{prop.discount}% desc.</p>}
                  </div>
                </div>

                {/* Status actions + controls */}
                <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-2 mt-4 pt-4 border-t border-violet-50">
                  <div className="flex gap-1.5 overflow-x-auto pb-1 -mx-1 px-1 sm:flex-wrap sm:overflow-visible sm:p-0 sm:m-0">
                    {["draft", "sent", "accepted", "rejected"].map(s => (
                      <button key={s} onClick={() => updateStatus(prop.id, s)}
                        className={`min-h-10 whitespace-nowrap text-xs px-2.5 py-1.5 rounded-lg font-medium border transition-all ${prop.status === s ? STATUS_CFG[s].color + " border-transparent" : "border-slate-200 text-slate-400 hover:border-violet-300 hover:text-slate-600"}`}>
                        {STATUS_CFG[s].label}
                      </button>
                    ))}
                  </div>
                  <div className="hidden sm:block flex-1" />
                  <div className="flex gap-2 sm:contents">
                  <button
                    onClick={() => setDialog({ mode: "view", proposal: prop })}
                    className="min-h-11 flex flex-1 sm:flex-none items-center justify-center gap-1.5 text-xs text-slate-600 hover:text-slate-900 font-semibold px-3 py-1.5 border border-slate-200 rounded-xl hover:bg-slate-50">
                    <Eye size={13} /> Ver PDF
                  </button>
                  <button
                    onClick={() => setDialog({ mode: "edit", proposal: prop })}
                    className="min-h-11 flex flex-1 sm:flex-none items-center justify-center gap-1.5 text-xs text-violet-500 hover:text-violet-700 font-semibold px-3 py-1.5 border border-violet-200 rounded-xl hover:bg-violet-50">
                    <Pencil size={12} /> Editar
                  </button>
                  <button
                    onClick={() => setDialog({ mode: "duplicate", proposal: prop })}
                    className="min-h-11 flex flex-1 sm:flex-none items-center justify-center gap-1.5 text-xs text-violet-500 hover:text-violet-700 font-semibold px-3 py-1.5 border border-violet-200 rounded-xl hover:bg-violet-50">
                    <Copy size={12} /> Duplicar
                  </button>
                  <button onClick={() => deleteProposal(prop.id)} aria-label="Excluir proposta"
                    className="min-h-11 min-w-11 flex items-center justify-center text-xs text-red-400 hover:text-red-600 px-3 py-1.5 border border-red-100 rounded-xl hover:bg-red-50">
                    <Trash2 size={13} />
                  </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
