"use client";
import { useCallback, useEffect, useState } from "react";
import { api, type Project } from "../lib/api-client";
import {
  Plus, Search, ArrowRight, MapPin, Loader2, X, AlertCircle,
  CreditCard, LockKeyhole, ShieldAlert, Star,
} from "lucide-react";

const statusColors: Record<string, string> = {
  BRIEFING: "bg-slate-100 text-slate-600 border-slate-200",
  CONCEITO: "bg-amber-100 text-amber-700 border-amber-200",
  ANTEPROJETO: "bg-blue-100 text-blue-700 border-blue-200",
  EXECUTIVO: "bg-violet-100 text-violet-700 border-violet-200",
  OBRA: "bg-orange-100 text-orange-700 border-orange-200",
  ENTREGUE: "bg-green-100 text-green-700 border-green-200",
  PAUSADO: "bg-slate-100 text-slate-500 border-slate-200",
  CANCELADO: "bg-red-100 text-red-500 border-red-200",
};
const statusLabel: Record<string, string> = {
  BRIEFING:"Briefing",CONCEITO:"Conceito",ANTEPROJETO:"Anteprojeto",
  EXECUTIVO:"Executivo",OBRA:"Em Obra",ENTREGUE:"Entregue",
  PAUSADO:"Pausado",CANCELADO:"Cancelado",
};

const typeLabel: Record<string, string> = {
  residencial:"Residencial", comercial:"Comercial", corporativo:"Corporativo",
};

function NewProjectModal({ onClose, onCreated }: { onClose: () => void; onCreated: (p: Project) => void }) {
  const [form, setForm] = useState({
    name: "", clientName: "", clientEmail: "", clientPhone: "",
    type: "residencial", budget: "", area: "", address: "",
    description: "", startDate: "", endDate: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const set = (k: string, v: string) => setForm(p => ({ ...p, [k]: v }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(""); setLoading(true);
    try {
      const project = await api.projects.create({
        ...form,
        budget: Number(form.budget) || 0,
        area: form.area ? Number(form.area) : undefined,
        createDefaultStages: true,
      });
      onCreated(project);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Não foi possível criar o projeto.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white rounded-t-3xl sm:rounded-2xl w-full max-w-lg shadow-2xl max-h-[92dvh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-b border-violet-100 flex-shrink-0">
          <h2 className="font-bold text-violet-900">Novo Projeto</h2>
          <button type="button" aria-label="Fechar" onClick={onClose} className="w-11 h-11 -mr-2 flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-600 hover:bg-violet-50"><X size={19}/></button>
        </div>
        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4 overflow-y-auto overscroll-contain">
          {error && (
            <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-600 text-sm px-3 py-2.5 rounded-xl">
              <AlertCircle size={14}/> {error}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-500 mb-1.5">Nome do projeto *</label>
              <input value={form.name} onChange={e=>set("name",e.target.value)} required placeholder="Ex: Residência Silva"
                className="w-full min-h-12 border border-violet-200 rounded-xl px-3 py-2.5 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"/>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1.5">Cliente *</label>
              <input value={form.clientName} onChange={e=>set("clientName",e.target.value)} required placeholder="Nome do cliente"
                className="w-full min-h-12 border border-violet-200 rounded-xl px-3 py-2.5 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"/>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1.5">Tipo</label>
              <select value={form.type} onChange={e=>set("type",e.target.value)}
                className="w-full min-h-12 border border-violet-200 rounded-xl px-3 py-2.5 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-violet-400 bg-white">
                <option value="residencial">Residencial</option>
                <option value="comercial">Comercial</option>
                <option value="corporativo">Corporativo</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1.5">Email do cliente</label>
              <input type="email" value={form.clientEmail} onChange={e=>set("clientEmail",e.target.value)} placeholder="email@cliente.com"
                className="w-full min-h-12 border border-violet-200 rounded-xl px-3 py-2.5 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"/>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1.5">Telefone do cliente</label>
              <input value={form.clientPhone} onChange={e=>set("clientPhone",e.target.value)} placeholder="(11) 99999-9999"
                className="w-full min-h-12 border border-violet-200 rounded-xl px-3 py-2.5 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"/>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1.5">Orçamento (R$)</label>
              <input type="number" value={form.budget} onChange={e=>set("budget",e.target.value)} placeholder="0"
                className="w-full min-h-12 border border-violet-200 rounded-xl px-3 py-2.5 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"/>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1.5">Área (m²)</label>
              <input type="number" value={form.area} onChange={e=>set("area",e.target.value)} placeholder="0"
                className="w-full min-h-12 border border-violet-200 rounded-xl px-3 py-2.5 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"/>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-500 mb-1.5">Endereço</label>
              <input value={form.address} onChange={e=>set("address",e.target.value)} placeholder="Cidade, Estado"
                className="w-full min-h-12 border border-violet-200 rounded-xl px-3 py-2.5 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"/>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1.5">Início</label>
              <input type="date" value={form.startDate} onChange={e=>set("startDate",e.target.value)}
                className="w-full min-h-12 border border-violet-200 rounded-xl px-3 py-2.5 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"/>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1.5">Previsão de entrega</label>
              <input type="date" value={form.endDate} onChange={e=>set("endDate",e.target.value)}
                className="w-full min-h-12 border border-violet-200 rounded-xl px-3 py-2.5 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"/>
            </div>
          </div>
          <div className="bg-violet-50 rounded-xl p-3 text-xs text-violet-600 border border-violet-100">
            ✓ As etapas padrão serão criadas automaticamente (Briefing → Executivo → Obra)
          </div>
          <div className="flex gap-3 pt-2 sticky bottom-0 bg-white pb-[max(0px,env(safe-area-inset-bottom))]">
            <button type="button" onClick={onClose}
              className="flex-1 min-h-12 py-2.5 border border-violet-200 rounded-xl text-sm font-semibold text-slate-500 hover:bg-slate-50">
              Cancelar
            </button>
            <button type="submit" disabled={loading}
              className="flex-1 min-h-12 py-2.5 bg-violet-600 text-white rounded-xl text-sm font-semibold hover:bg-violet-700 disabled:bg-violet-400 flex items-center justify-center gap-2">
              {loading ? <><Loader2 size={14} className="animate-spin"/> Criando...</> : "Criar Projeto"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface BillingState {
  paymentPaused: boolean;
  priorityLimit: number;
  activeProjectCount: number;
  selectedPriorityCount: number;
}

interface Props {
  onSelectProject: (id: string) => void;
  billingState?: BillingState | null;
  canManageBilling?: boolean;
  onNavigateBilling?: () => void;
  onPrioritiesUpdated?: (selectedPriorityCount: number) => void;
}

export default function Projects({
  onSelectProject,
  billingState,
  canManageBilling = false,
  onNavigateBilling,
  onPrioritiesUpdated,
}: Props) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState("todos");
  const [showModal, setShowModal] = useState(false);
  const [savingPriorityId, setSavingPriorityId] = useState<string | null>(null);
  const [priorityError, setPriorityError] = useState("");

  const load = useCallback(() => {
    setLoading(true);
    api.projects.list()
      .then(setProjects)
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const frame = requestAnimationFrame(load);
    return () => cancelAnimationFrame(frame);
  }, [load]);

  const togglePriority = async (project: Project) => {
    if (!billingState?.paymentPaused || !canManageBilling || savingPriorityId) return;

    const selectedIds = projects
      .filter((item) => item.isPriority && !["ENTREGUE", "CANCELADO"].includes(item.status))
      .map((item) => item.id);
    const nextIds = project.isPriority
      ? selectedIds.filter((id) => id !== project.id)
      : [...selectedIds, project.id];

    if (nextIds.length > billingState.priorityLimit) {
      setPriorityError(
        `O plano gratuito permite até ${billingState.priorityLimit} projetos prioritários. Remova uma prioridade antes de escolher outra.`,
      );
      return;
    }

    setSavingPriorityId(project.id);
    setPriorityError("");
    try {
      const result = await api.projects.setPriorities(nextIds);
      const selected = new Set(result.projectIds);
      setProjects((current) => current.map((item) => {
        const active = !["ENTREGUE", "CANCELADO"].includes(item.status);
        const isPriority = selected.has(item.id);
        return {
          ...item,
          isPriority,
          billingLocked: active && !isPriority,
        };
      }));
      onPrioritiesUpdated?.(result.selectedPriorityCount);
    } catch (err: unknown) {
      setPriorityError(err instanceof Error ? err.message : "Não foi possível atualizar as prioridades.");
    } finally {
      setSavingPriorityId(null);
    }
  };

  const filtered = projects.filter(p => {
    const matchSearch = !search || p.name.toLowerCase().includes(search.toLowerCase()) || p.clientName.toLowerCase().includes(search.toLowerCase());
    const matchType = filterType === "todos" || p.type === filterType;
    return matchSearch && matchType;
  });

  if (loading) return <div className="flex items-center justify-center h-96"><Loader2 size={28} className="animate-spin text-violet-400"/></div>;

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto">
      {showModal && <NewProjectModal onClose={() => setShowModal(false)} onCreated={p => { setProjects(prev => [p, ...prev]); setShowModal(false); }}/>}

      <div className="flex items-start justify-between gap-3 mb-5 sm:mb-6">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-violet-900">Projetos</h1>
          <p className="text-slate-400 text-sm mt-0.5">{projects.length} projetos</p>
        </div>
        <button onClick={() => setShowModal(true)}
          className="min-h-11 flex items-center gap-2 bg-violet-600 text-white text-sm font-semibold px-3 sm:px-4 py-2.5 rounded-xl hover:bg-violet-700 transition-colors shadow-sm shadow-violet-200 flex-shrink-0">
          <Plus size={16}/> <span className="hidden xs:inline">Novo </span>Projeto
        </button>
      </div>

      {billingState?.paymentPaused && (
        <div className="mb-5 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950 shadow-sm sm:p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex min-w-0 gap-3">
              <div className="flex h-10 w-10 flex-none items-center justify-center rounded-xl border border-amber-200 bg-white text-amber-700">
                <ShieldAlert size={19} />
              </div>
              <div className="min-w-0">
                <h2 className="font-semibold">Plano pausado por pagamento pendente</h2>
                <p className="mt-1 text-sm leading-5 text-amber-800">
                  Escolha até {billingState.priorityLimit} projetos ativos para manter disponíveis dentro do plano gratuito.
                  Os demais ficam bloqueados até a regularização do pagamento.
                </p>
                <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-amber-200 bg-white px-3 py-1.5 text-xs font-bold text-amber-800">
                  <Star size={13} className="fill-amber-400 text-amber-500" />
                  {projects.filter((project) => project.isPriority && !["ENTREGUE", "CANCELADO"].includes(project.status)).length}/{billingState.priorityLimit} prioridades selecionadas
                </div>
                {!canManageBilling && (
                  <p className="mt-2 text-xs font-medium text-amber-800">
                    Somente um administrador pode escolher as prioridades e regularizar o pagamento.
                  </p>
                )}
              </div>
            </div>
            {onNavigateBilling && (
              <button
                type="button"
                onClick={onNavigateBilling}
                className="flex min-h-11 w-full flex-none items-center justify-center gap-2 rounded-xl bg-amber-900 px-4 text-sm font-semibold text-white transition-colors hover:bg-amber-950 sm:w-auto"
              >
                <CreditCard size={16} /> Regularizar pagamento
              </button>
            )}
          </div>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-6">
        <div className="relative w-full sm:flex-1 sm:max-w-xs">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/>
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar projeto ou cliente..."
            className="w-full min-h-12 pl-9 pr-4 py-2.5 border border-violet-100 rounded-xl text-base sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-violet-300 text-slate-700 placeholder-slate-400"/>
        </div>
        <div className="flex items-center gap-2 overflow-x-auto pb-1 -mx-4 px-4 sm:m-0 sm:p-0 scrollbar-hide">
          {["todos","residencial","comercial","corporativo"].map(type => (
            <button key={type} onClick={() => setFilterType(type)}
              className={`min-h-11 px-4 py-2 rounded-xl text-sm font-medium transition-all capitalize whitespace-nowrap ${filterType === type ? "bg-violet-600 text-white shadow-sm" : "bg-white border border-violet-100 text-slate-500 hover:border-violet-300"}`}>
              {type === "todos" ? "Todos" : typeLabel[type]}
            </button>
          ))}
        </div>
      </div>

      {(error || priorityError) && (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-600">
          <AlertCircle size={15} className="mt-0.5 flex-none" />
          <span>{priorityError || error}</span>
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="text-center py-20">
          <FolderOpen size={40} className="text-violet-200 mx-auto mb-4"/>
          <p className="text-slate-400">Nenhum projeto encontrado</p>
          <button onClick={() => setShowModal(true)} className="mt-4 bg-violet-600 text-white text-sm font-semibold px-5 py-2.5 rounded-xl hover:bg-violet-700">
            Criar primeiro projeto
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map(project => {
            const active = !["ENTREGUE", "CANCELADO"].includes(project.status);
            const locked = project.billingLocked === true;
            return (
            <article
              key={project.id}
              onClick={() => { if (!locked) onSelectProject(project.id); }}
              className={`group rounded-2xl border bg-white p-4 transition-all sm:p-5 ${
                locked
                  ? "cursor-not-allowed border-slate-200 bg-slate-50/80"
                  : "cursor-pointer border-violet-100 hover:border-violet-300 hover:shadow-md hover:shadow-violet-100"
              }`}
            >
              <div className="flex items-start justify-between gap-3 mb-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-violet-100 flex items-center justify-center font-bold text-violet-700 text-sm">
                    {project.clientName.slice(0,2).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <h3 className={`truncate text-sm font-semibold ${locked ? "text-slate-600" : "text-violet-900 group-hover:text-violet-700"}`}>{project.name}</h3>
                    <p className="text-xs text-slate-400 truncate">{project.clientName}</p>
                  </div>
                </div>
                <div className="flex flex-none flex-col items-end gap-2">
                  <span className={`text-xs px-2.5 py-1 rounded-full font-medium border whitespace-nowrap flex-shrink-0 ${statusColors[project.status] ?? "bg-slate-100 text-slate-500 border-slate-200"}`}>
                    {statusLabel[project.status] ?? project.status}
                  </span>
                  {billingState?.paymentPaused && active && (
                    <button
                      type="button"
                      onClick={(event) => { event.stopPropagation(); void togglePriority(project); }}
                      disabled={!canManageBilling || savingPriorityId !== null}
                      aria-pressed={project.isPriority}
                      title={canManageBilling ? (project.isPriority ? "Remover prioridade" : "Manter projeto disponível") : "Somente administradores podem alterar prioridades"}
                      className={`flex min-h-10 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                        project.isPriority
                          ? "border-amber-300 bg-amber-100 text-amber-800"
                          : "border-slate-200 bg-white text-slate-600 hover:border-amber-300 hover:text-amber-700"
                      }`}
                    >
                      {savingPriorityId === project.id
                        ? <Loader2 size={14} className="animate-spin" />
                        : <Star size={14} className={project.isPriority ? "fill-amber-400 text-amber-500" : ""} />}
                      {project.isPriority ? "Prioridade" : "Priorizar"}
                    </button>
                  )}
                </div>
              </div>
              {locked && (
                <div className="mb-4 flex items-start gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs leading-5 text-slate-600">
                  <LockKeyhole size={15} className="mt-0.5 flex-none text-slate-500" />
                  <span>Projeto bloqueado. Marque-o como prioridade ou regularize o pagamento para abrir.</span>
                </div>
              )}
              <div className="mb-4">
                <div className="flex justify-between text-xs text-slate-400 mb-1.5">
                  <span>Progresso geral</span>
                  <span className="font-semibold text-violet-600">{project.progress}%</span>
                </div>
                <div className="h-2 bg-violet-50 rounded-full overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-violet-400 to-violet-600 rounded-full transition-all" style={{ width: `${project.progress}%` }}/>
                </div>
              </div>
              {project.stages && project.stages.length > 0 && (
                <div className="flex gap-1 mb-4 flex-wrap">
                  {project.stages.map(stage => (
                    <span key={stage.id} className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                      stage.status==="APROVADO"?"bg-green-100 text-green-600":
                      stage.status==="EM_ANDAMENTO"?"bg-violet-100 text-violet-600":
                      stage.status==="APROVACAO"?"bg-amber-100 text-amber-600":"bg-slate-100 text-slate-400"}`}>
                      {stage.name}
                    </span>
                  ))}
                </div>
              )}
              <div className="flex items-center justify-between gap-3 pt-3 border-t border-violet-50">
                <div className="flex items-center gap-x-4 gap-y-1 text-xs text-slate-400 flex-wrap min-w-0">
                  {project.address && <span className="flex items-center gap-1 min-w-0"><MapPin size={11} className="flex-shrink-0"/><span className="truncate">{project.address.split(",")[0]}</span></span>}
                  {project.area && <span>{project.area}m²</span>}
                  {project.budget > 0 && <span>R$ {(project.budget/1000).toFixed(0)}k</span>}
                </div>
                {locked ? (
                  <LockKeyhole size={14} className="flex-none text-slate-400" />
                ) : (
                  <button
                    type="button"
                    onClick={(event) => { event.stopPropagation(); onSelectProject(project.id); }}
                    aria-label={`Abrir projeto ${project.name}`}
                    className="flex h-10 w-10 flex-none items-center justify-center rounded-xl text-violet-300 transition-colors hover:bg-violet-50 hover:text-violet-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"
                  >
                    <ArrowRight size={15} />
                  </button>
                )}
              </div>
            </article>
          );})}
        </div>
      )}
    </div>
  );
}

function FolderOpen({ size, className }: { size: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="m6 14 1.45-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.55 6a2 2 0 0 1-1.94 1.5H4a2 2 0 0 1-2-2V5c0-1.1.9-2 2-2h3.93a2 2 0 0 1 1.66.9l.82 1.2a2 2 0 0 0 1.66.9H18a2 2 0 0 1 2 2v2"/>
    </svg>
  );
}
