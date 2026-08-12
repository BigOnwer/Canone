"use client";
import { useEffect, useState, useRef, useCallback } from "react";
import { api, type Project, type Stage, type Supplier } from "../lib/api-client";
import { useUpload } from "../lib/useUpload";
import {
  ArrowLeft, CheckCircle2, Clock, AlertCircle, Circle, Zap, XCircle,
  MessageSquare, FileText, DollarSign, Users, MapPin, ThumbsUp,
  ThumbsDown, Loader2, Send, Plus, Trash2, Edit3, Globe,
  Download, Upload, File as FileIcon, Image as ImageIcon,
  ChevronUp, ChevronDown, X, Check, Eye,
} from "lucide-react";
import ClientPortalManager from "./ClientPortalManager";
import QuoteRequestsPanel from "./QuoteRequestsPanel";
import ProjectSchedule from "./ProjectSchedule";
import ChangeRequestsPanel from "./ChangeRequestsPanel";
import ProjectHealthPanel from "./ProjectHealthPanel";
import ProjectAccessPanel from "./ProjectAccessPanel";
import ProjectOperationsPanel from "./ProjectOperationsPanel";
import ReceivablesPanel from "./ReceivablesPanel";
import PlanUpgradeNotice from "./PlanUpgradeNotice";
import { planIncludesFeature, type PlanKey } from "@/app/lib/plans";

// ── Types ─────────────────────────────────────────────────────────────────────
interface StageFile {
  id: string; name: string; url: string; mimeType?: string;
  description?: string; visibleToClient: boolean; createdAt: string;
  version?: number; replacesFileId?: string | null;
  approvalStatus?: "PENDING" | "APPROVED" | "CHANGES_REQUESTED";
  clientFeedback?: string | null; reviewedAt?: string | null;
  uploadedBy?: { name: string };
}
interface Deliverable { id: string; name: string; done: boolean; fileUrl?: string; }

const STAGE_STATUS = {
  PENDENTE:     { label: "Pendente",             color: "text-slate-400",  bg: "bg-slate-100",  border: "border-slate-200",  icon: Circle },
  EM_ANDAMENTO: { label: "Em andamento",          color: "text-blue-600",   bg: "bg-blue-50",    border: "border-blue-200",   icon: Zap },
  APROVACAO:    { label: "Aguard. aprovação",     color: "text-amber-600",  bg: "bg-amber-50",   border: "border-amber-300",  icon: AlertCircle },
  APROVADO:     { label: "Aprovado",              color: "text-green-600",  bg: "bg-green-50",   border: "border-green-200",  icon: CheckCircle2 },
  REPROVADO:    { label: "Reprovado",             color: "text-red-600",    bg: "bg-red-50",     border: "border-red-200",    icon: XCircle },
} as const;

type StageStatusKey = keyof typeof STAGE_STATUS;

function fileIcon(mime?: string) {
  if (mime?.startsWith("image/")) return <ImageIcon size={14} className="text-blue-500 flex-shrink-0" />;
  return <FileIcon size={14} className="text-violet-500 flex-shrink-0" />;
}

// ── File upload area ───────────────────────────────────────────────────────────
function FileUploadArea({ projectId, stageId, deliverables, files, onUploaded }: {
  projectId: string; stageId: string;
  deliverables: Deliverable[];
  files: StageFile[];
  onUploaded: (file: StageFile) => void;
}) {
  const { upload, uploading, progress, error: uploadError, setError: setUploadError } = useUpload(`projects/${projectId}/stages/${stageId}`);
  const [description, setDescription] = useState("");
  const [visibleToClient, setVisibleToClient] = useState(true);
  const [linkedDeliverableId, setLinkedDeliverableId] = useState("");
  const [replacesFileId, setReplacesFileId] = useState("");
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const dropRef = useRef<HTMLDivElement>(null);
  const [dragOver, setDragOver] = useState(false);

  const handleFile = async (file: File) => {
    setError(""); setUploadError("");
    const uploaded = await upload(file);
    if (!uploaded) return;

    try {
      const res = await fetch(`/api/projects/${projectId}/stages/${stageId}/files`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: uploaded.name, url: uploaded.url,
          size: uploaded.size, mimeType: uploaded.mimeType,
          description: description.trim() || null,
          visibleToClient,
          deliverableId: linkedDeliverableId || null,
          replacesFileId: replacesFileId || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      onUploaded(data);
      setDescription(""); setLinkedDeliverableId(""); setReplacesFileId("");
    } catch (caughtError: unknown) {
      setError(caughtError instanceof Error ? caughtError.message : "Não foi possível salvar o arquivo.");
    }
  };

  return (
    <div className="space-y-3">
      {/* Drop zone */}
      <div
        ref={dropRef}
        onDragOver={e => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={e => { e.preventDefault(); setDragOver(false); const f = e.dataTransfer.files[0]; if (f) handleFile(f); }}
        onClick={() => !uploading && fileRef.current?.click()}
        className={`border-2 border-dashed rounded-xl p-5 text-center cursor-pointer transition-all ${dragOver ? "border-violet-500 bg-violet-50" : "border-violet-200 hover:border-violet-400 hover:bg-violet-50/50"}`}
      >
        <input ref={fileRef} type="file" className="hidden"
          onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f); e.target.value = ""; }} />
        {uploading ? (
          <div>
            <Loader2 size={20} className="animate-spin text-violet-400 mx-auto mb-2" />
            <p className="text-sm text-violet-600 font-medium">Enviando... {progress}%</p>
            <div className="h-1.5 bg-violet-100 rounded-full mt-2 overflow-hidden">
              <div className="h-full bg-violet-500 rounded-full transition-all" style={{ width: `${progress}%` }} />
            </div>
          </div>
        ) : (
          <>
            <Upload size={20} className="text-violet-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-600">Clique ou arraste um arquivo aqui</p>
            <p className="text-xs text-slate-400 mt-1">PDF, imagens, DWG, ZIP · até 50MB</p>
          </>
        )}
      </div>

      {/* Options */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold text-slate-500 mb-1">Descrição (opcional)</label>
          <input value={description} onChange={e => setDescription(e.target.value)}
            placeholder="Ex: Planta baixa pav. térreo"
            className="w-full border border-violet-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-violet-400" />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-500 mb-1">Vincular entregável</label>
          <select value={linkedDeliverableId} onChange={e => setLinkedDeliverableId(e.target.value)}
            className="w-full border border-violet-200 rounded-xl px-3 py-2 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-violet-400">
            <option value="">Nenhum</option>
            {deliverables.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-500 mb-1">Versão do arquivo</label>
        <select value={replacesFileId} onChange={e => setReplacesFileId(e.target.value)} className="w-full border border-violet-200 rounded-xl px-3 py-2 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-violet-400">
          <option value="">Novo arquivo</option>
          {files.map(file => <option key={file.id} value={file.id}>Nova versão de {file.name} (v{file.version ?? 1})</option>)}
        </select>
      </div>

      <label className="flex items-center gap-2 cursor-pointer">
        <input type="checkbox" checked={visibleToClient} onChange={e => setVisibleToClient(e.target.checked)}
          className="w-4 h-4 accent-violet-600" />
        <span className="text-xs font-medium text-slate-700 flex items-center gap-1">
          <Eye size={12} className="text-violet-400" /> Visível para o cliente no portal
        </span>
      </label>

      {(error || uploadError) && (
        <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">{error || uploadError}</p>
      )}
    </div>
  );
}

// ── Deliverable row ────────────────────────────────────────────────────────────
function DeliverableRow({ d, onToggle, onDelete }: {
  d: Deliverable;
  onToggle: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="flex items-center gap-3 p-3 rounded-xl bg-violet-50 border border-violet-100 group">
      <button onClick={onToggle}
        className={`w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 border-2 transition-all ${d.done ? "bg-green-500 border-green-500" : "border-violet-300 hover:border-violet-500"}`}>
        {d.done && <Check size={11} className="text-white" />}
      </button>
      <span className={`text-sm flex-1 ${d.done ? "line-through text-slate-400" : "text-slate-700"}`}>{d.name}</span>
      {d.fileUrl && (
        <a href={d.fileUrl} target="_blank" rel="noreferrer"
          className="text-xs text-violet-500 font-medium flex items-center gap-1 hover:text-violet-700">
          <Download size={11} />
        </a>
      )}
      <button onClick={onDelete} className="opacity-0 group-hover:opacity-100 text-slate-300 hover:text-red-500 transition-all">
        <Trash2 size={13} />
      </button>
    </div>
  );
}

// ── Main Component ─────────────────────────────────────────────────────────────
// Wrapper leve que carrega suppliers do estúdio e renderiza o painel de
// solicitações de cotação dentro da aba Financeiro do ProjectDetail —
// sem duplicar a lógica de carregamento que já existe no Quotes.tsx.
function QuoteRequestsSectionInProject({ projectId, suppliers: initialSuppliers }: {
  projectId: string; suppliers: Supplier[];
}) {
  const [suppliers, setSuppliers] = useState<Supplier[]>(initialSuppliers);

  useEffect(() => {
    if (initialSuppliers.length > 0) return; // já tem suppliers do projeto
    api.suppliers.list().then(setSuppliers).catch(() => {});
  }, [initialSuppliers.length]);

  // Cria um objeto Project mínimo compatível com QuoteRequestsPanel
  const fakeProject = { id: projectId } as Project;

  return (
    <QuoteRequestsPanel
      project={fakeProject}
      suppliers={suppliers}
      onChanged={() => {}} // refresh do projeto pai seria feito aqui se necessário
    />
  );
}

interface Props { projectId: string; onBack: () => void; accessPlan: PlanKey; }

export default function ProjectDetail({ projectId, onBack, accessPlan }: Props) {
  const [project, setProject] = useState<Project | null>(null);
  const [stageFiles, setStageFiles] = useState<Record<string, StageFile[]>>({});
  const [loading, setLoading] = useState(true);
  const [activeStageId, setActiveStageId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"etapas" | "operacao" | "saude" | "cronograma" | "horas" | "financeiro" | "mudancas" | "portal">("etapas");
  const [comment, setComment] = useState("");
  const [savingComment, setSavingComment] = useState(false);
  const [updatingStage, setUpdatingStage] = useState(false);
  // Deliverable add
  const [newDeliverable, setNewDeliverable] = useState("");
  const [addingDeliverable, setAddingDeliverable] = useState(false);
  // Stage progress edit
  const [editProgress, setEditProgress] = useState(false);
  const [progressVal, setProgressVal] = useState(0);
  // Horas previstas da etapa (item 1.2 — fundação do previsto vs. realizado)
  const [editEstimatedHours, setEditEstimatedHours] = useState(false);
  const [estimatedHoursVal, setEstimatedHoursVal] = useState<number | "">("");
  // Upload panel
  const [showUpload, setShowUpload] = useState(false);
  // Rentabilidade (carregada só quando a aba Financeiro é aberta)
  const [profitability, setProfitability] = useState<{
    budget: number; laborCost: number; laborBilled: number; supplierCost: number;
    totalCost: number; profit: number; marginPct: number;
    stages: { stageId: string; name: string; estimatedHours: number | null; actualHours: number; pct: number | null; overBudget: boolean }[];
  } | null>(null);
  const [profitabilityError, setProfitabilityError] = useState(false);
  const canUsePortal = planIncludesFeature(accessPlan, "clientPortal");
  const canUseQuotes = planIncludesFeature(accessPlan, "quotes");
  const canUseReports = planIncludesFeature(accessPlan, "reports");
  const canUseTimeTracking = planIncludesFeature(accessPlan, "timeTracking");

  const load = useCallback(() => {
    api.projects.get(projectId)
      .then(p => {
        setProject(p);
        if (p.stages?.length) {
          const active = p.stages.find(s => s.status === "EM_ANDAMENTO" || s.status === "APROVACAO") ?? p.stages[0];
          setActiveStageId((current) => {
            if (current) return current;
            setProgressVal(active.progress);
            return active.id;
          });
        }
      })
      .finally(() => setLoading(false));
  }, [projectId]);

  useEffect(() => { load(); }, [load]);

  // Load files for active stage
  useEffect(() => {
    if (!activeStageId || stageFiles[activeStageId]) return;
    fetch(`/api/projects/${projectId}/stages/${activeStageId}/files`)
      .then(r => r.json())
      .then(files => setStageFiles(prev => ({ ...prev, [activeStageId]: files })));
  }, [activeStageId, projectId, stageFiles]);

  // Carrega o relatório de rentabilidade só quando a aba Financeiro é aberta
  // pela primeira vez — evita custo de cálculo em todo carregamento da página.
  useEffect(() => {
    if (!canUseReports || activeTab !== "financeiro" || profitability || profitabilityError) return;
    const controller = new AbortController();
    fetch(`/api/projects/${projectId}/profitability`, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error("Não foi possível carregar a rentabilidade.");
        return response.json();
      })
      .then(setProfitability)
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setProfitabilityError(true);
      });
    return () => controller.abort();
  }, [activeTab, projectId, profitability, profitabilityError, canUseReports]);

  const activeStage = project?.stages?.find(s => s.id === activeStageId) ?? null;
  const files = activeStageId ? (stageFiles[activeStageId] ?? []) : [];

  const selectStage = (s: Stage) => {
    setActiveStageId(s.id);
    setProgressVal(s.progress);
    setEstimatedHoursVal(s.estimatedHours ?? "");
    setShowUpload(false);
    setEditProgress(false);
    setEditEstimatedHours(false);
  };

  // ── Stage actions ──────────────────────────────────────────────────────────
  const updateStageStatus = async (stageId: string, status: StageStatusKey) => {
    setUpdatingStage(true);
    try {
      await api.stages.update(projectId, stageId, { status });
      load();
    } finally { setUpdatingStage(false); }
  };

  const saveProgress = async () => {
    if (!activeStageId) return;
    await api.stages.update(projectId, activeStageId, { progress: progressVal });
    setProject(p => p ? {
      ...p,
      stages: p.stages!.map(s => s.id === activeStageId ? { ...s, progress: progressVal } : s),
    } : p);
    setEditProgress(false);
  };

  // Horas previstas por etapa — fundação do "previsto vs. realizado" que
  // alimenta o relatório de rentabilidade (aba Financeiro).
  const saveEstimatedHours = async () => {
    if (!activeStageId) return;
    const value = estimatedHoursVal === "" ? null : Number(estimatedHoursVal);
    await api.stages.update(projectId, activeStageId, { estimatedHours: value });
    setProject(p => p ? {
      ...p,
      stages: p.stages!.map(s => s.id === activeStageId ? { ...s, estimatedHours: value } : s),
    } : p);
    setEditEstimatedHours(false);
    // Invalida o relatório de rentabilidade cacheado, já que a previsão mudou
    setProfitability(null);
  };

  const saveStageDates = async (stageId: string, startDate: string, endDate: string) => {
    await api.stages.update(projectId, stageId, { startDate, endDate });
    load();
  };

  const saveStageDependencies = async (stageId: string, dependsOnIds: string[]) => {
    await api.stages.update(projectId, stageId, { dependsOnIds });
    load();
  };

  // ── Deliverables ───────────────────────────────────────────────────────────
  const addDeliverable = async () => {
    if (!newDeliverable.trim() || !activeStageId) return;
    setAddingDeliverable(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/stages/${activeStageId}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deliverables: [{ name: newDeliverable.trim() }] }),
      });
      if (res.ok) { setNewDeliverable(""); load(); }
    } finally { setAddingDeliverable(false); }
  };

  const toggleDeliverable = async (deliverableId: string, done: boolean) => {
    if (!activeStageId) return;
    await fetch(`/api/projects/${projectId}/stages/${activeStageId}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ deliverables: [{ id: deliverableId, done: !done }] }),
    });
    load();
  };

  const deleteDeliverable = async (deliverableId: string) => {
    // soft delete via update — set name to indicate deleted (or implement delete endpoint)
    // For now: we'll just reload; a real DELETE endpoint would be cleaner
    if (!confirm("Remover este entregável?")) return;
    await fetch(`/api/projects/${projectId}/stages/${activeStageId}/files`, {
      method: "DELETE", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ deliverableId }),
    });
    load();
  };

  // ── Comments ───────────────────────────────────────────────────────────────
  const postComment = async () => {
    if (!comment.trim() || !project) return;
    setSavingComment(true);
    try {
      const c = await api.comments.create(projectId, comment.trim(), activeStageId ?? undefined);
      setComment("");
      setProject(p => p ? {
        ...p,
        stages: p.stages?.map(s => s.id === activeStageId
          ? { ...s, comments: [c, ...(s.comments ?? [])] }
          : s),
      } : p);
    } finally { setSavingComment(false); }
  };

  // ── Files ──────────────────────────────────────────────────────────────────
  const deleteFile = async (fileId: string) => {
    if (!confirm("Remover este arquivo?")) return;
    await fetch(`/api/projects/${projectId}/stages/${activeStageId}/files`, {
      method: "DELETE", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fileId }),
    });
    setStageFiles(prev => ({
      ...prev,
      [activeStageId!]: (prev[activeStageId!] ?? []).filter(f => f.id !== fileId),
    }));
  };

  const toggleFileVisibility = async (file: StageFile) => {
    const res = await fetch(`/api/projects/${projectId}/stages/${activeStageId}/files`, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fileId: file.id, visibleToClient: !file.visibleToClient }),
    });
    if (res.ok) {
      setStageFiles(prev => ({
        ...prev,
        [activeStageId!]: (prev[activeStageId!] ?? []).map(f =>
          f.id === file.id ? { ...f, visibleToClient: !f.visibleToClient } : f
        ),
      }));
    }
  };

  // ── Render ─────────────────────────────────────────────────────────────────
  if (loading) return <div className="flex items-center justify-center h-96"><Loader2 size={28} className="animate-spin text-violet-400" /></div>;
  if (!project) return <div className="p-6 text-center text-slate-400">Projeto não encontrado</div>;

  const budgetPct = project.budget > 0 ? Math.round((project.spent / project.budget) * 100) : 0;

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto">
      {/* Back */}
      <button onClick={onBack} className="flex items-center gap-2 text-sm text-violet-500 hover:text-violet-700 mb-5 font-medium">
        <ArrowLeft size={15} /> Projetos
      </button>

      {/* Header */}
      <div className="flex items-start justify-between mb-6">
        <div className="flex items-center gap-3 sm:gap-4 min-w-0">
          <div className="w-12 h-12 rounded-xl bg-violet-100 flex items-center justify-center font-bold text-violet-700">
            {project.clientName.slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold text-violet-900 break-words">{project.name}</h1>
            <div className="flex items-center gap-x-3 gap-y-1 text-sm text-slate-400 mt-1 flex-wrap">
              <span className="flex items-center gap-1"><Users size={12} />{project.clientName}</span>
              {project.address && <span className="flex items-center gap-1"><MapPin size={12} />{project.address}</span>}
              {project.area && <span className="flex items-center gap-1"><FileText size={12} />{project.area}m²</span>}
            </div>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 mb-6">
        <div className="bg-white rounded-2xl border border-violet-100 p-4">
          <p className="text-xs text-slate-400 mb-1">Orçamento</p>
          <p className="text-xl font-bold text-violet-900">R$ {(project.budget / 1000).toFixed(0)}k</p>
          <p className="text-xs text-slate-400 mt-0.5 mb-2">R$ {(project.spent / 1000).toFixed(0)}k executado ({budgetPct}%)</p>
          <div className="h-1.5 bg-violet-50 rounded-full overflow-hidden">
            <div className={`h-full rounded-full ${budgetPct > 90 ? "bg-red-400" : "bg-violet-500"}`} style={{ width: `${Math.min(budgetPct, 100)}%` }} />
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-violet-100 p-4">
          <p className="text-xs text-slate-400 mb-1">Progresso geral</p>
          <p className="text-xl font-bold text-violet-900">{project.progress}%</p>
          <p className="text-xs text-slate-400 mt-0.5 mb-2">{project.stages?.filter(s => s.status === "APROVADO").length ?? 0} de {project.stages?.length ?? 0} etapas aprovadas</p>
          <div className="h-1.5 bg-violet-50 rounded-full overflow-hidden">
            <div className="h-full bg-violet-500 rounded-full" style={{ width: `${project.progress}%` }} />
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-violet-100 p-4">
          <p className="text-xs text-slate-400 mb-1">Prazo</p>
          <p className="text-xl font-bold text-violet-900">
            {project.endDate ? new Date(project.endDate).toLocaleDateString("pt-BR", { month: "short", year: "numeric" }) : "—"}
          </p>
          <p className="text-xs text-slate-400 mt-0.5">
            {project.startDate ? `Início: ${new Date(project.startDate).toLocaleDateString("pt-BR", { month: "short", year: "numeric" })}` : "Não definido"}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 mb-5 bg-violet-50 p-1 rounded-xl w-full sm:w-fit overflow-x-auto scrollbar-hide">
        {(["etapas", "operacao", "saude", "cronograma", "horas", "financeiro", "mudancas", "portal"] as const).map(tab => (
          <button key={tab} onClick={() => setActiveTab(tab)}
            className={`min-h-11 px-4 sm:px-5 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-all flex items-center gap-1.5 ${activeTab === tab ? "bg-white text-violet-700 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}>
            {tab === "portal" && <Globe size={13} />}
            {tab === "etapas" ? "Etapas" : tab === "operacao" ? "Operação" : tab === "saude" ? "Saúde" : tab === "cronograma" ? "Cronograma" : tab === "horas" ? "Horas" : tab === "financeiro" ? "Financeiro" : tab === "mudancas" ? "Alterações" : "Portal"}
          </button>
        ))}
      </div>

      {/* ── ETAPAS ── */}
      {activeTab === "etapas" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-5">
          {/* Timeline */}
          <div className="lg:col-span-1 bg-white rounded-2xl border border-violet-100 p-4">
            <h3 className="font-semibold text-violet-900 text-sm mb-4">Linha do Tempo</h3>
            <div className="space-y-1">
              {project.stages?.map((s, i) => {
                const cfg = STAGE_STATUS[s.status as StageStatusKey] ?? STAGE_STATUS.PENDENTE;
                const Icon = cfg.icon;
                const isLast = i === (project.stages?.length ?? 0) - 1;
                const isActive = s.id === activeStageId;
                return (
                  <div key={s.id} className="flex gap-3">
                    <div className="flex flex-col items-center">
                      <button onClick={() => selectStage(s as Stage)}
                        className={`w-8 h-8 rounded-full flex items-center justify-center transition-all z-10 border-2 ${isActive ? "bg-violet-600 border-violet-600 shadow-md" : s.status === "APROVADO" ? "bg-green-500 border-green-500" : s.status === "REPROVADO" ? "bg-red-400 border-red-400" : s.status === "APROVACAO" ? "bg-amber-400 border-amber-400 animate-pulse" : "bg-white border-violet-200"}`}>
                        <Icon size={14} className={isActive || s.status === "APROVADO" || s.status === "REPROVADO" || s.status === "APROVACAO" ? "text-white" : cfg.color} />
                      </button>
                      {!isLast && <div className={`w-0.5 h-8 mt-1 rounded-full ${s.status === "APROVADO" ? "bg-green-200" : "bg-violet-100"}`} />}
                    </div>
                    <button onClick={() => selectStage(s as Stage)} className={`pb-6 text-left flex-1 min-w-0 transition-opacity ${isActive ? "" : "opacity-60 hover:opacity-90"}`}>
                      <p className={`text-sm font-semibold truncate ${isActive ? "text-violet-700" : "text-slate-700"}`}>{s.name}</p>
                      <span className={`text-xs font-medium ${cfg.color}`}>{cfg.label}</span>
                      {s.status === "EM_ANDAMENTO" && (
                        <div className="h-1 bg-violet-100 rounded-full mt-1 overflow-hidden">
                          <div className="h-full bg-violet-400 rounded-full" style={{ width: `${s.progress}%` }} />
                        </div>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Stage detail */}
          {activeStage && (
            <div className="lg:col-span-2 space-y-4">
              {/* Stage header card */}
              {(() => {
                const cfg = STAGE_STATUS[activeStage.status as StageStatusKey] ?? STAGE_STATUS.PENDENTE;
                const Icon = cfg.icon;
                return (
                  <div className={`bg-white rounded-2xl border-2 p-4 sm:p-5 ${cfg.border}`}>
                    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 mb-4">
                      <div>
                        <h2 className="font-bold text-violet-900 text-lg">{activeStage.name}</h2>
                        <div className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full font-semibold mt-1 ${cfg.bg} ${cfg.color}`}>
                          <Icon size={11} />{cfg.label}
                        </div>
                      </div>
                      <div className="flex gap-2 flex-wrap sm:justify-end">
                        {activeStage.status === "PENDENTE" && (
                          <button onClick={() => updateStageStatus(activeStage.id, "EM_ANDAMENTO")} disabled={updatingStage}
                            className="min-h-11 flex items-center gap-1.5 bg-blue-600 text-white text-xs font-semibold px-3 py-2 rounded-xl hover:bg-blue-700 disabled:opacity-50">
                            {updatingStage ? <Loader2 size={12} className="animate-spin" /> : <Zap size={12} />} Iniciar
                          </button>
                        )}
                        {activeStage.status === "EM_ANDAMENTO" && (
                          <button onClick={() => updateStageStatus(activeStage.id, "APROVACAO")} disabled={updatingStage}
                            className="min-h-11 flex items-center gap-1.5 bg-amber-500 text-white text-xs font-semibold px-3 py-2 rounded-xl hover:bg-amber-600 disabled:opacity-50">
                            {updatingStage ? <Loader2 size={12} className="animate-spin" /> : <ThumbsUp size={12} />} Enviar p/ aprovação
                          </button>
                        )}
                        {activeStage.status === "APROVACAO" && (
                          <>
                            <button onClick={() => updateStageStatus(activeStage.id, "APROVADO")} disabled={updatingStage}
                              className="min-h-11 flex items-center gap-1.5 bg-green-600 text-white text-xs font-semibold px-3 py-2 rounded-xl hover:bg-green-700 disabled:opacity-50">
                              <ThumbsUp size={12} /> Aprovar
                            </button>
                            <button onClick={() => updateStageStatus(activeStage.id, "REPROVADO")} disabled={updatingStage}
                              className="min-h-11 flex items-center gap-1.5 border border-red-200 text-red-500 text-xs font-semibold px-3 py-2 rounded-xl hover:bg-red-50 disabled:opacity-50">
                              <ThumbsDown size={12} /> Reprovar
                            </button>
                          </>
                        )}
                        {(activeStage.status === "REPROVADO" || activeStage.status === "APROVADO") && (
                          <button onClick={() => updateStageStatus(activeStage.id, "EM_ANDAMENTO")} disabled={updatingStage}
                            className="min-h-11 flex items-center gap-1.5 border border-violet-200 text-violet-600 text-xs font-semibold px-3 py-2 rounded-xl hover:bg-violet-50 disabled:opacity-50">
                            <Zap size={12} /> Reabrir
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Progress */}
                    <div className="mb-5">
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-xs text-slate-400">Progresso da etapa</span>
                        {editProgress ? (
                          <div className="flex items-center gap-2">
                            <input type="number" min={0} max={100} value={progressVal}
                              onChange={e => setProgressVal(Math.min(100, Math.max(0, Number(e.target.value))))}
                              className="w-16 border border-violet-300 rounded-lg px-2 py-0.5 text-xs text-center focus:outline-none focus:ring-1 focus:ring-violet-400" />
                            <button onClick={saveProgress} className="text-green-600 hover:text-green-700"><Check size={14} /></button>
                            <button onClick={() => setEditProgress(false)} className="text-slate-400 hover:text-slate-600"><X size={14} /></button>
                          </div>
                        ) : (
                          <button onClick={() => { setEditProgress(true); setProgressVal(activeStage.progress); }}
                            className="flex items-center gap-1 text-xs font-semibold text-violet-600 hover:text-violet-800">
                            <span>{activeStage.progress}%</span>
                            <Edit3 size={11} />
                          </button>
                        )}
                      </div>
                      <div className="h-2.5 bg-violet-50 rounded-full overflow-hidden">
                        <div className="h-full bg-gradient-to-r from-violet-400 to-violet-600 rounded-full transition-all"
                          style={{ width: `${activeStage.progress}%` }} />
                      </div>
                    </div>

                    {/* Horas previstas — alimenta o relatório de rentabilidade */}
                    <div className="mb-5 flex items-center justify-between bg-violet-50 rounded-xl px-3 py-2.5">
                      <span className="text-xs text-slate-500 flex items-center gap-1.5"><Clock size={12} className="text-violet-400" />Horas previstas</span>
                      {editEstimatedHours ? (
                        <div className="flex items-center gap-2">
                          <input type="number" min={0} step={0.5} value={estimatedHoursVal}
                            onChange={e => setEstimatedHoursVal(e.target.value === "" ? "" : Number(e.target.value))}
                            placeholder="ex: 40"
                            className="w-20 border border-violet-300 rounded-lg px-2 py-1 text-xs text-center focus:outline-none focus:ring-1 focus:ring-violet-400" />
                          <button onClick={saveEstimatedHours} className="text-green-600 hover:text-green-700"><Check size={14} /></button>
                          <button onClick={() => setEditEstimatedHours(false)} className="text-slate-400 hover:text-slate-600"><X size={14} /></button>
                        </div>
                      ) : (
                        <button onClick={() => { setEditEstimatedHours(true); setEstimatedHoursVal(activeStage.estimatedHours ?? ""); }}
                          className="flex items-center gap-1 text-xs font-semibold text-violet-600 hover:text-violet-800">
                          <span>{activeStage.estimatedHours ? `${activeStage.estimatedHours}h` : "Definir"}</span>
                          <Edit3 size={11} />
                        </button>
                      )}
                    </div>

                    {/* Deliverables */}
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Entregáveis</h4>
                        <span className="text-xs text-slate-400">
                          {(activeStage.deliverables ?? []).filter(d => d.done).length}/{(activeStage.deliverables ?? []).length} concluídos
                        </span>
                      </div>
                      <div className="space-y-2 mb-3">
                        {(activeStage.deliverables ?? []).length === 0 && (
                          <p className="text-xs text-slate-400 italic py-2">Nenhum entregável. Adicione abaixo.</p>
                        )}
                        {(activeStage.deliverables ?? []).map(d => (
                          <DeliverableRow
                            key={d.id} d={d}
                            onToggle={() => toggleDeliverable(d.id, d.done)}
                            onDelete={() => deleteDeliverable(d.id)}
                          />
                        ))}
                      </div>
                      {/* Add deliverable */}
                      <div className="flex gap-2">
                        <input value={newDeliverable} onChange={e => setNewDeliverable(e.target.value)}
                          onKeyDown={e => e.key === "Enter" && addDeliverable()}
                          placeholder="Adicionar entregável..."
                          className="flex-1 min-w-0 min-h-12 border border-violet-200 rounded-xl px-3 py-2 text-base sm:text-sm placeholder-slate-300 focus:outline-none focus:ring-2 focus:ring-violet-300" />
                        <button onClick={addDeliverable} disabled={!newDeliverable.trim() || addingDeliverable}
                          className="w-12 h-12 bg-violet-600 text-white rounded-xl hover:bg-violet-700 disabled:bg-violet-300 flex items-center justify-center flex-shrink-0">
                          {addingDeliverable ? <Loader2 size={13} className="animate-spin" /> : <Plus size={14} />}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Files section */}
              <div className="bg-white rounded-2xl border border-violet-100 p-4 sm:p-5">
                <div className="flex items-center justify-between gap-3 mb-4">
                  <div className="flex items-center gap-2">
                    <Upload size={15} className="text-violet-500" />
                    <h3 className="font-bold text-violet-900 text-sm">Arquivos da etapa</h3>
                    <span className="text-xs bg-violet-100 text-violet-600 px-2 py-0.5 rounded-full font-semibold">{files.length}</span>
                  </div>
                  <button onClick={() => setShowUpload(!showUpload)}
                    className="min-h-11 flex flex-shrink-0 items-center gap-1.5 text-xs font-semibold text-violet-600 hover:text-violet-800 bg-violet-50 hover:bg-violet-100 px-3 py-1.5 rounded-xl transition-all">
                    <Plus size={13} /> Enviar arquivo
                    {showUpload ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                  </button>
                </div>

                {showUpload && (
                  <div className="mb-4 p-4 bg-violet-50 rounded-xl border border-violet-100">
                    <FileUploadArea
                      projectId={projectId}
                      stageId={activeStage.id}
                      deliverables={activeStage.deliverables ?? []}
                      files={files}
                      onUploaded={file => {
                        setStageFiles(prev => ({
                          ...prev,
                          [activeStage.id]: [file, ...(prev[activeStage.id] ?? [])],
                        }));
                        setShowUpload(false);
                        load(); // reload to mark deliverable done if linked
                      }}
                    />
                  </div>
                )}

                {files.length === 0 ? (
                  <p className="text-xs text-slate-400 italic text-center py-4">Nenhum arquivo nesta etapa</p>
                ) : (
                  <div className="space-y-2">
                    {files.map(file => (
                      <div key={file.id} className="flex items-center gap-3 p-3 rounded-xl border border-violet-50 hover:border-violet-200 hover:bg-violet-50/50 group transition-all">
                        {fileIcon(file.mimeType)}
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-slate-700 truncate">{file.name}</p>
                          {file.description && <p className="text-xs text-slate-400">{file.description}</p>}
                          <p className="text-xs text-slate-400">Versão {file.version ?? 1}{file.approvalStatus === "APPROVED" ? " · aprovada pelo cliente" : file.approvalStatus === "CHANGES_REQUESTED" ? " · ajustes solicitados" : " · aguardando revisão"}</p>
                          {file.clientFeedback && <p className="text-xs text-amber-700 mt-1">Cliente: {file.clientFeedback}</p>}
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="text-xs text-slate-400">{new Date(file.createdAt).toLocaleDateString("pt-BR")}</span>
                            {file.uploadedBy && <span className="text-xs text-slate-400">por {file.uploadedBy.name}</span>}
                            {file.visibleToClient && <span className="text-xs bg-green-100 text-green-600 px-1.5 py-0.5 rounded-full font-medium">visível ao cliente</span>}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-all">
                          <button onClick={() => toggleFileVisibility(file)} title={file.visibleToClient ? "Ocultar do cliente" : "Mostrar ao cliente"}
                            className={`p-1.5 rounded-lg transition-all ${file.visibleToClient ? "text-green-500 hover:bg-green-50" : "text-slate-300 hover:bg-slate-100"}`}>
                            <Eye size={13} />
                          </button>
                          <a href={file.url} target="_blank" rel="noreferrer"
                            className="p-1.5 rounded-lg text-violet-400 hover:text-violet-700 hover:bg-violet-100 transition-all">
                            <Download size={13} />
                          </a>
                          <button onClick={() => deleteFile(file.id)}
                            className="p-1.5 rounded-lg text-slate-300 hover:text-red-500 hover:bg-red-50 transition-all">
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Comments */}
              <div className="bg-white rounded-2xl border border-violet-100 p-5">
                <div className="flex items-center gap-2 mb-4">
                  <MessageSquare size={14} className="text-violet-400" />
                  <h3 className="font-bold text-violet-900 text-sm">Comentários internos</h3>
                </div>
                <div className="flex gap-3 mb-4">
                  <textarea value={comment} onChange={e => setComment(e.target.value)}
                    placeholder="Adicione um comentário sobre esta etapa..."
                    className="flex-1 border border-violet-100 rounded-xl p-3 text-sm text-slate-600 placeholder-slate-300 focus:outline-none focus:ring-2 focus:ring-violet-300 resize-none"
                    rows={2} />
                  <button onClick={postComment} disabled={!comment.trim() || savingComment}
                    className="self-end bg-violet-600 text-white p-3 rounded-xl hover:bg-violet-700 disabled:opacity-40">
                    {savingComment ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
                  </button>
                </div>
                <div className="space-y-3">
                  {(activeStage.comments ?? []).length === 0 ? (
                    <p className="text-xs text-slate-400 italic text-center py-2">Nenhum comentário</p>
                  ) : (
                    (activeStage.comments ?? []).map(c => (
                      <div key={c.id} className="flex gap-3">
                        <div className="w-7 h-7 rounded-full bg-violet-100 flex items-center justify-center text-xs font-bold text-violet-700 flex-shrink-0">
                          {(c.user?.name ?? "?").slice(0, 2).toUpperCase()}
                        </div>
                        <div className="flex-1 bg-violet-50 rounded-xl p-3">
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-xs font-semibold text-violet-900">{c.user?.name}</span>
                            <span className="text-xs text-slate-400">{new Date(c.createdAt).toLocaleDateString("pt-BR")}</span>
                          </div>
                          <p className="text-sm text-slate-600">{c.content}</p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── HORAS ── */}
      {activeTab === "saude" && <>{canUseReports ? <ProjectHealthPanel projectId={project.id} /> : <PlanUpgradeNotice title="Saúde e riscos são do plano Pro" description="Acompanhe riscos, atrasos e indicadores consolidados do projeto." />}<ProjectAccessPanel projectId={project.id} /></>}
      {activeTab === "operacao" && <ProjectOperationsPanel projectId={project.id} stages={project.stages ?? []} canUseApprovals={canUsePortal} />}

      {activeTab === "cronograma" && (
        <ProjectSchedule stages={project.stages ?? []} onSaveDates={saveStageDates} onSaveDependencies={saveStageDependencies} />
      )}

      {activeTab === "horas" && (canUseTimeTracking ? (
        <div className="bg-white rounded-2xl border border-violet-100 p-5">
          <h3 className="font-bold text-violet-900 mb-4 flex items-center gap-2">
            <Clock size={16} className="text-violet-500" /> Horas Lançadas
          </h3>
          {(project.timeEntries ?? []).length === 0 ? (
            <p className="text-sm text-slate-400 text-center py-8">Nenhuma hora lançada neste projeto</p>
          ) : (
            <div className="space-y-2">
              {(project.timeEntries ?? []).map(entry => (
                <div key={entry.id} className="flex items-center gap-4 p-3 bg-violet-50 rounded-xl">
                  <div className="w-8 h-8 rounded-full bg-violet-100 flex items-center justify-center text-xs font-bold text-violet-700 flex-shrink-0">
                    {(entry.user?.name ?? "?").slice(0, 2).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-700 truncate">{entry.description}</p>
                    <p className="text-xs text-slate-400">{new Date(entry.date).toLocaleDateString("pt-BR")} · {entry.category}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold text-violet-700">{entry.hours}h</p>
                    {entry.billable && <p className="text-xs text-green-500">faturável</p>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : <PlanUpgradeNotice title="Gestão de horas é do plano Pro" description="Registre horas por projeto e etapa e acompanhe custos e valores faturáveis." />)}

      {/* ── FINANCEIRO ── */}
      {activeTab === "financeiro" && (
        <div className="space-y-5">
          <ReceivablesPanel projectId={project.id} />
          {!canUseReports ? (
            <PlanUpgradeNotice title="Rentabilidade avançada é do plano Pro" description="Compare orçamento, custo real e margem por etapa do projeto." />
          ) : profitabilityError ? (
            <div className="border border-red-200 bg-red-50 p-4 text-sm text-red-700">Não foi possível carregar a rentabilidade agora.</div>
          ) : !profitability ? (
            <div className="flex items-center justify-center py-12"><Loader2 size={24} className="animate-spin text-violet-400" /></div>
          ) : profitability ? (
            <>
              {/* Margem e custo real — a métrica que faltava: orçado vs. custo real vs. margem */}
              <div className="bg-white rounded-2xl border border-violet-100 p-5">
                <h3 className="font-bold text-violet-900 mb-4 flex items-center gap-2">
                  <DollarSign size={16} className="text-violet-500" /> Rentabilidade do Projeto
                </h3>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
                  {[
                    { label: "Orçamento", value: profitability.budget, text: "text-violet-700", bg: "bg-violet-50" },
                    { label: "Custo de mão de obra", value: profitability.laborCost, text: "text-slate-700", bg: "bg-slate-50" },
                    { label: "Custo de fornecedores", value: profitability.supplierCost, text: "text-slate-700", bg: "bg-slate-50" },
                    { label: "Custo total real", value: profitability.totalCost, text: "text-amber-700", bg: "bg-amber-50" },
                  ].map(item => (
                    <div key={item.label} className={`rounded-xl p-3 ${item.bg}`}>
                      <p className="text-xs text-slate-400 mb-1">{item.label}</p>
                      <p className={`text-lg font-bold ${item.text}`}>R$ {item.value.toLocaleString("pt-BR", { maximumFractionDigits: 0 })}</p>
                    </div>
                  ))}
                </div>
                <div className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 p-4 rounded-xl ${profitability.profit >= 0 ? "bg-green-50 border border-green-200" : "bg-red-50 border border-red-200"}`}>
                  <div>
                    <p className={`text-sm font-semibold ${profitability.profit >= 0 ? "text-green-700" : "text-red-700"}`}>
                      Margem prevista: {profitability.marginPct.toFixed(1)}%
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {profitability.profit >= 0 ? "Lucro estimado" : "Estouro de custo"} com base no custo real até agora
                    </p>
                  </div>
                  <p className={`text-2xl font-black ${profitability.profit >= 0 ? "text-green-700" : "text-red-700"}`}>
                    R$ {Math.abs(profitability.profit).toLocaleString("pt-BR", { maximumFractionDigits: 0 })}
                  </p>
                </div>
              </div>

              {/* Previsto vs. realizado por etapa */}
              {profitability.stages.length > 0 && (
                <div className="bg-white rounded-2xl border border-violet-100 p-5">
                  <h3 className="font-bold text-violet-900 mb-4 flex items-center gap-2">
                    <Clock size={16} className="text-violet-500" /> Horas Previstas vs. Realizadas
                  </h3>
                  <div className="space-y-3">
                    {profitability.stages.map(s => (
                      <div key={s.stageId}>
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-sm font-medium text-slate-700">{s.name}</span>
                          <span className={`text-xs font-semibold ${s.overBudget ? "text-red-600" : "text-slate-500"}`}>
                            {s.actualHours}h {s.estimatedHours ? `de ${s.estimatedHours}h previstas` : "(sem previsão)"}
                          </span>
                        </div>
                        {s.estimatedHours ? (
                          <div className="h-2 bg-violet-50 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${s.overBudget ? "bg-red-400" : (s.pct ?? 0) >= 90 ? "bg-amber-400" : "bg-violet-500"}`}
                              style={{ width: `${Math.min(s.pct ?? 0, 100)}%` }}
                            />
                          </div>
                        ) : (
                          <p className="text-xs text-slate-400 italic">Defina horas previstas para comparar</p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : null}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white rounded-2xl border border-violet-100 p-5">
              <h3 className="font-bold text-violet-900 mb-4 flex items-center gap-2"><DollarSign size={16} className="text-violet-500" />Orçamento</h3>
              <div className="space-y-3">
                {[
                  { label: "Orçamento total", value: project.budget, color: "bg-violet-100", text: "text-violet-700" },
                  { label: "Executado", value: project.spent, color: "bg-violet-500", text: "text-white" },
                  { label: "Saldo", value: project.budget - project.spent, color: project.budget - project.spent < 0 ? "bg-red-100" : "bg-green-100", text: project.budget - project.spent < 0 ? "text-red-700" : "text-green-700" },
                ].map(item => (
                  <div key={item.label} className={`flex items-center justify-between p-3 rounded-xl ${item.color}`}>
                    <span className={`text-sm font-medium ${item.text}`}>{item.label}</span>
                    <span className={`font-bold ${item.text}`}>R$ {item.value.toLocaleString("pt-BR")}</span>
                  </div>
                ))}
              </div>
            </div>
            {canUseQuotes ? (
              <div className="bg-white rounded-2xl border border-violet-100 p-5">
                <QuoteRequestsSectionInProject projectId={project.id} suppliers={[]} />
              </div>
            ) : (
              <PlanUpgradeNotice compact title="Cotações são do plano Pro" description="Solicite e compare propostas de fornecedores dentro do projeto." />
            )}
          </div>
        </div>
      )}

      {/* ── PORTAL ── */}
      {activeTab === "mudancas" && (
        canUsePortal ? <ChangeRequestsPanel projectId={project.id} /> : <PlanUpgradeNotice title="Alterações com aceite do cliente são do plano Pro" description="Registre impactos e envie mudanças de escopo para decisão no portal." />
      )}

      {activeTab === "portal" && (
        canUsePortal ? <div className="bg-white rounded-2xl border border-violet-100 p-5 max-w-xl">
          <div className="flex items-center gap-2 mb-5">
            <Globe size={16} className="text-violet-500" />
            <h3 className="font-bold text-violet-900">Portal do Cliente</h3>
          </div>
          <ClientPortalManager projectId={project.id} />
        </div> : <PlanUpgradeNotice title="Portal do cliente é do plano Pro" description="Compartilhe o andamento, arquivos, mensagens e aprovações por um link seguro." />
      )}
    </div>
  );
}
