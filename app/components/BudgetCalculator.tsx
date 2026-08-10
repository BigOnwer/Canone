"use client";
import { useEffect, useState } from "react";
import {
  Calculator, Plus, Trash2, FileText, Eye, X,
  Download, Check, Loader2, AlertCircle, ChevronDown,
  Clock, Ruler, DollarSign, Building2, User, Mail, Sparkles
} from "lucide-react";
import { api, type Project } from "../lib/api-client";

// ── Types ─────────────────────────────────────────────────────────────────────
interface BudgetItem {
  id?: string; category: string; description: string;
  unit: string; qty: number; unitPrice: number;
}
interface ProposalForm {
  title: string; projectId: string;
  area?: number; hourlyRate: number;
  discount: number; validDays: number; notes: string;
  items: BudgetItem[];
}
interface SavedProposal extends ProposalForm {
  id: string; subtotal: number; total: number; status: string;
  createdAt: string; aiGenerated: boolean;
  project: { name: string; clientName: string; clientEmail?: string };
}

interface AiBudgetItem {
  category?: string;
  description?: string;
  unit?: string;
  qty?: number | string;
  unitPrice?: number | string;
}

interface AiBudgetResponse {
  error?: string;
  result?: {
    title?: string;
    notes?: string;
    items?: AiBudgetItem[];
  };
}

interface BudgetSaveResponse extends SavedProposal {
  error?: string;
}

type BudgetField = "hourlyRate" | "area" | "discount" | "validDays";

const errorMessage = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback;

const CATEGORIES = ["Briefing","Estudo Preliminar","Anteprojeto","Projeto Executivo","Detalhamento","Visualização 3D","Gerenciamento","Outros"];
const UNITS = ["h","m²","vb","un","conj"];

const FMT = (v: number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(v);
const FMT_N = (v: number) => new Intl.NumberFormat("pt-BR").format(v);

const BLANK_ITEM = (): BudgetItem => ({ category: "Projeto Executivo", description: "", unit: "h", qty: 1, unitPrice: 200 });

const DEFAULT_FORM: ProposalForm = {
  title: "Proposta de Honorários Profissionais",
  projectId: "",
  hourlyRate: 200,
  discount: 0,
  validDays: 30,
  notes: "• Valores válidos por {validDays} dias a partir da data de emissão.\n• Forma de pagamento: a combinar entre as partes.\n• Este orçamento não inclui taxas de ART/RRT, aprovações em órgãos públicos, ensaios laboratoriais ou materiais de construção.\n• Revisões além das previstas em contrato poderão gerar cobranças adicionais.",
  items: [],
};

// ── PDF Preview ───────────────────────────────────────────────────────────────
function ProposalPreview({ form, project, studioName, onClose }: {
  form: ProposalForm; project: Project | null; studioName: string; onClose: () => void;
}) {
  const [issuedAt] = useState(() => new Date());
  const subtotal = form.items.reduce((s, i) => s + i.qty * i.unitPrice, 0);
  const discountAmt = subtotal * (form.discount / 100);
  const total = subtotal - discountAmt;
  const totalHours = form.items.filter(i => i.unit === "h").reduce((s, i) => s + i.qty, 0);
  const today = issuedAt.toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" });
  const validUntil = new Date(issuedAt.getTime() + form.validDays * 86400000).toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" });

  // Group items by category
  const grouped = form.items.reduce<Record<string, BudgetItem[]>>((acc, item) => {
    acc[item.category] = [...(acc[item.category] ?? []), item];
    return acc;
  }, {});

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 overflow-auto">
      <div className="bg-white w-full max-w-3xl rounded-2xl shadow-2xl max-h-[95vh] flex flex-col">
        {/* Actions bar */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 flex-shrink-0">
          <h2 className="font-bold text-slate-800">Prévia da Proposta</h2>
          <div className="flex gap-2">
            <button onClick={() => window.print()}
              className="flex items-center gap-2 text-sm font-semibold text-violet-600 border border-violet-200 px-4 py-2 rounded-xl hover:bg-violet-50">
              <Download size={14} /> Imprimir / Salvar PDF
            </button>
            <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-600"><X size={18} /></button>
          </div>
        </div>

        {/* Proposal document */}
        <div className="flex-1 overflow-y-auto p-0">
          <div id="proposal-doc" className="bg-white mx-auto" style={{ maxWidth: "750px" }}>

            {/* Header with studio branding */}
            <div className="bg-gradient-to-r from-violet-700 to-violet-900 px-10 py-8 text-white">
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2.5 mb-4">
                    <div className="w-9 h-9 bg-white/20 rounded-xl flex items-center justify-center">
                      <Building2 size={18} className="text-white" />
                    </div>
                    <span className="font-black text-xl tracking-tight">{studioName}</span>
                  </div>
                  <h1 className="text-2xl font-black leading-tight mb-1">{form.title}</h1>
                  <p className="text-violet-200 text-sm">Proposta Técnica e Comercial</p>
                </div>
                <div className="text-right text-sm text-violet-200 space-y-1">
                  <p>Data: <span className="text-white font-semibold">{today}</span></p>
                  <p>Validade: <span className="text-white font-semibold">{validUntil}</span></p>
                  <div className="mt-3 bg-white/15 rounded-xl px-3 py-2">
                    <p className="text-xs text-violet-300">TOTAL DA PROPOSTA</p>
                    <p className="text-2xl font-black text-white">{FMT(total)}</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="px-10 py-8 space-y-8">
              {/* Project & client info */}
              <div className="grid grid-cols-2 gap-6">
                <div className="bg-slate-50 rounded-xl p-4 border border-slate-100">
                  <div className="flex items-center gap-2 mb-3">
                    <Building2 size={14} className="text-violet-500" />
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Projeto</p>
                  </div>
                  <p className="font-bold text-slate-800">{project?.name ?? "—"}</p>
                  {form.area && <p className="text-sm text-slate-500 mt-1">Área: {FMT_N(form.area)}m²</p>}
                  <p className="text-sm text-slate-500 capitalize">{project?.type ?? "—"}</p>
                </div>
                <div className="bg-slate-50 rounded-xl p-4 border border-slate-100">
                  <div className="flex items-center gap-2 mb-3">
                    <User size={14} className="text-violet-500" />
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Cliente</p>
                  </div>
                  <p className="font-bold text-slate-800">{project?.clientName ?? "—"}</p>
                  {project?.clientEmail && (
                    <p className="text-sm text-slate-500 mt-1 flex items-center gap-1">
                      <Mail size={11} />{project.clientEmail}
                    </p>
                  )}
                  {project?.address && <p className="text-sm text-slate-500">{project.address}</p>}
                </div>
              </div>

              {/* Items by category */}
              <div>
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-1 h-5 bg-violet-600 rounded-full" />
                  <h2 className="font-bold text-slate-800">Escopo dos Serviços</h2>
                </div>
                <div className="space-y-4">
                  {Object.entries(grouped).map(([category, items]) => {
                    const catTotal = items.reduce((s, i) => s + i.qty * i.unitPrice, 0);
                    return (
                      <div key={category} className="border border-slate-200 rounded-xl overflow-hidden">
                        <div className="bg-violet-50 px-4 py-2.5 flex items-center justify-between">
                          <span className="text-sm font-bold text-violet-900">{category}</span>
                          <span className="text-sm font-bold text-violet-700">{FMT(catTotal)}</span>
                        </div>
                        <table className="w-full text-sm">
                          <tbody>
                            {items.map((item, i) => (
                              <tr key={i} className={`${i < items.length-1 ? "border-b border-slate-100" : ""}`}>
                                <td className="px-4 py-2.5 text-slate-700">{item.description || "—"}</td>
                                <td className="px-4 py-2.5 text-center text-slate-500 whitespace-nowrap w-20">
                                  {FMT_N(item.qty)} {item.unit}
                                </td>
                                <td className="px-4 py-2.5 text-right text-slate-500 whitespace-nowrap w-24">
                                  {item.unit === "h" ? `${FMT(item.unitPrice)}/h` : FMT(item.unitPrice)}
                                </td>
                                <td className="px-4 py-2.5 text-right font-semibold text-slate-800 whitespace-nowrap w-28">
                                  {FMT(item.qty * item.unitPrice)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Summary */}
              <div className="grid grid-cols-2 gap-6">
                {/* Metrics */}
                <div className="bg-violet-50 rounded-xl p-4 border border-violet-100 space-y-3">
                  <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Resumo Técnico</p>
                  {totalHours > 0 && (
                    <div className="flex items-center justify-between text-sm">
                      <span className="flex items-center gap-2 text-slate-600"><Clock size={13} className="text-violet-500"/>Total de horas</span>
                      <span className="font-bold text-slate-800">{FMT_N(totalHours)}h</span>
                    </div>
                  )}
                  {form.area && totalHours > 0 && (
                    <div className="flex items-center justify-between text-sm">
                      <span className="flex items-center gap-2 text-slate-600"><Ruler size={13} className="text-violet-500"/>Horas por m²</span>
                      <span className="font-bold text-slate-800">{(totalHours / form.area).toFixed(1)}h/m²</span>
                    </div>
                  )}
                  {form.area && (
                    <div className="flex items-center justify-between text-sm">
                      <span className="flex items-center gap-2 text-slate-600"><DollarSign size={13} className="text-violet-500"/>R$ por m²</span>
                      <span className="font-bold text-slate-800">{FMT(total / form.area)}</span>
                    </div>
                  )}
                </div>

                {/* Totals */}
                <div className="space-y-2">
                  <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">Valores</p>
                  <div className="flex justify-between text-sm py-2 border-b border-slate-100">
                    <span className="text-slate-500">Subtotal</span>
                    <span className="font-semibold text-slate-700">{FMT(subtotal)}</span>
                  </div>
                  {form.discount > 0 && (
                    <div className="flex justify-between text-sm py-2 border-b border-slate-100">
                      <span className="text-green-600">Desconto ({form.discount}%)</span>
                      <span className="font-semibold text-green-600">-{FMT(discountAmt)}</span>
                    </div>
                  )}
                  <div className="flex justify-between pt-3">
                    <span className="font-black text-slate-800 text-lg">Total</span>
                    <span className="font-black text-violet-700 text-xl">{FMT(total)}</span>
                  </div>
                </div>
              </div>

              {/* Notes */}
              {form.notes && (
                <div className="border-t border-slate-200 pt-6">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="w-1 h-5 bg-violet-600 rounded-full" />
                    <h2 className="font-bold text-slate-800">Condições Gerais</h2>
                  </div>
                  <div className="bg-slate-50 rounded-xl p-4 border border-slate-100">
                    <pre className="text-sm text-slate-600 whitespace-pre-wrap font-sans leading-relaxed">
                      {form.notes.replace("{validDays}", String(form.validDays))}
                    </pre>
                  </div>
                </div>
              )}

              {/* Signature area */}
              <div className="border-t border-slate-200 pt-6">
                <div className="grid grid-cols-2 gap-8">
                  <div>
                    <div className="border-t-2 border-slate-300 pt-3 mt-12">
                      <p className="text-sm font-semibold text-slate-700">{studioName}</p>
                      <p className="text-xs text-slate-400">Responsável Técnico</p>
                    </div>
                  </div>
                  <div>
                    <div className="border-t-2 border-slate-300 pt-3 mt-12">
                      <p className="text-sm font-semibold text-slate-700">{project?.clientName ?? "Cliente"}</p>
                      <p className="text-xs text-slate-400">Aprovação do Cliente</p>
                    </div>
                  </div>
                </div>
              </div>

              <p className="text-center text-xs text-slate-400 border-t border-slate-100 pt-4">
                Documento gerado via Canonê · {today}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Main calculator ───────────────────────────────────────────────────────────
export default function BudgetCalculator() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [proposals, setProposals] = useState<SavedProposal[]>([]);
  const [form, setForm] = useState<ProposalForm>({ ...DEFAULT_FORM });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [error, setError] = useState("");
  const [aiGenerating, setAiGenerating] = useState(false);
  const [aiError, setAiError] = useState("");
  const [aiGeneratedFlag, setAiGeneratedFlag] = useState(false);
  const [studioName, setStudioName] = useState("Meu Estúdio");
  const [view, setView] = useState<"editor" | "list">("editor");

  const selectedProject = projects.find(p => p.id === form.projectId) ?? null;
  const subtotal = form.items.reduce((s, i) => s + i.qty * i.unitPrice, 0);
  const discountAmt = subtotal * (form.discount / 100);
  const total = subtotal - discountAmt;
  const totalHours = form.items.filter(i => i.unit === "h").reduce((s, i) => s + i.qty, 0);

  useEffect(() => {
    Promise.all([
      api.projects.list(),
      fetch("/api/budget").then(r => r.json()).catch(() => []),
      fetch("/api/studio").then(r => r.json()).catch(() => null),
    ]).then(([ps, props, studio]) => {
      setProjects(ps);
      setProposals(Array.isArray(props) ? props : []);
      if (studio?.name) setStudioName(studio.name);
      if (ps[0]) setForm(f => ({ ...f, projectId: ps[0].id }));
    }).finally(() => setLoading(false));
  }, []);

  const setItem = (idx: number, key: keyof BudgetItem, val: string) => {
    setForm(f => {
      const items = f.items.map((item, i) =>
        i === idx ? { ...item, [key]: key === "qty" || key === "unitPrice" ? Number(val) : val } : item
      );
      return { ...f, items };
    });
  };

  const addItem = () => setForm(f => ({ ...f, items: [...f.items, { ...BLANK_ITEM(), unitPrice: f.hourlyRate }] }));
  const removeItem = (idx: number) => setForm(f => ({ ...f, items: f.items.filter((_, i) => i !== idx) }));

  // Quick-add from hourly rate
  const addHoursItem = (category: string, hours: number) => {
    setForm(f => ({
      ...f,
      items: [...f.items, { category, description: category, unit: "h", qty: hours, unitPrice: f.hourlyRate }],
    }));
  };

  // Conecta ao endpoint de IA que já existe no backend (/api/ai, action
  // generate_budget) — antes deste ponto, nenhuma tela do produto chamava
  // essa rota, então a funcionalidade existia mas era invisível ao usuário.
  const generateWithAI = async () => {
    if (!form.projectId) { setAiError("Selecione um projeto antes de gerar com IA."); return; }
    setAiGenerating(true); setAiError("");
    try {
      const res = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "generate_budget",
          projectId: form.projectId,
          context: {
            area: form.area,
            hourlyRate: form.hourlyRate,
            projectType: selectedProject?.type,
          },
        }),
      });
      const data = await res.json() as AiBudgetResponse;
      if (!res.ok) throw new Error(data.error ?? "Erro ao gerar orçamento com IA");

      const result = data.result;
      setForm(f => ({
        ...f,
        title: result?.title ?? f.title,
        notes: result?.notes ? result.notes.replace("{validDays}", String(f.validDays)) : f.notes,
        items: Array.isArray(result?.items)
          ? result.items.map((i) => ({
              category: i.category ?? "Projeto Executivo",
              description: i.description ?? "",
              unit: i.unit ?? "h",
              qty: Number(i.qty) || 0,
              unitPrice: Number(i.unitPrice) || 0,
            }))
          : f.items,
      }));
      setAiGeneratedFlag(true);
    } catch (error: unknown) {
      setAiError(errorMessage(error, "Não foi possível gerar o orçamento."));
    } finally {
      setAiGenerating(false);
    }
  };

  const save = async () => {
    if (!form.projectId || form.items.length === 0) { setError("Selecione um projeto e adicione pelo menos 1 item."); return; }
    setSaving(true); setError("");
    try {
      const res = await fetch("/api/budget", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, aiGenerated: aiGeneratedFlag }),
      });
      const data = await res.json() as BudgetSaveResponse;
      if (!res.ok) throw new Error(data.error);
      setProposals(p => [data, ...p]);
      setSaved(true); setTimeout(() => setSaved(false), 3000);
      setAiGeneratedFlag(false);
    } catch (error: unknown) { setError(errorMessage(error, "Não foi possível salvar a proposta.")); }
    finally { setSaving(false); }
  };

  const updateStatus = async (id: string, status: string) => {
    const res = await fetch(`/api/budget/${id}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      const updated = await res.json();
      setProposals(p => p.map(x => x.id === id ? { ...x, status: updated.status } : x));
    }
  };

  const deleteProposal = async (id: string) => {
    if (!confirm("Excluir esta proposta?")) return;
    await fetch(`/api/budget/${id}`, { method: "DELETE" });
    setProposals(p => p.filter(x => x.id !== id));
  };

  if (loading) return <div className="flex items-center justify-center h-96"><Loader2 size={28} className="animate-spin text-violet-400" /></div>;

  const STATUS_CFG: Record<string, { label: string; color: string }> = {
    draft:    { label: "Rascunho",  color: "bg-slate-100 text-slate-600" },
    sent:     { label: "Enviada",   color: "bg-blue-100 text-blue-700" },
    accepted: { label: "Aceita",    color: "bg-green-100 text-green-700" },
    rejected: { label: "Recusada",  color: "bg-red-100 text-red-600" },
  };

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {showPreview && (
        <ProposalPreview
          form={form} project={selectedProject}
          studioName={studioName} onClose={() => setShowPreview(false)}
        />
      )}

      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-violet-900">Orçamentos & Propostas</h1>
          <p className="text-slate-400 text-sm mt-0.5">Crie propostas profissionais para seus clientes</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex bg-violet-50 border border-violet-100 rounded-xl p-1">
            <button onClick={() => setView("editor")} className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${view==="editor"?"bg-white text-violet-700 shadow-sm":"text-slate-500"}`}>
              Nova proposta
            </button>
            <button onClick={() => setView("list")} className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all flex items-center gap-1.5 ${view==="list"?"bg-white text-violet-700 shadow-sm":"text-slate-500"}`}>
              Propostas salvas
              {proposals.length > 0 && <span className="bg-violet-600 text-white text-xs px-1.5 py-0.5 rounded-full">{proposals.length}</span>}
            </button>
          </div>
        </div>
      </div>

      {/* ── EDITOR ── */}
      {view === "editor" && (
        <div className="grid grid-cols-3 gap-6">
          {/* Left config panel */}
          <div className="space-y-4">
            {/* Project */}
            <div className="bg-white rounded-2xl border border-violet-100 p-4">
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Projeto</label>
              <div className="relative">
                <select value={form.projectId} onChange={e => setForm(f => ({ ...f, projectId: e.target.value }))}
                  className="w-full appearance-none border border-violet-200 rounded-xl px-3 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-violet-400 pr-8">
                  <option value="">Selecione...</option>
                  {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
                <ChevronDown size={13} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              </div>
              {selectedProject && (
                <p className="text-xs text-slate-400 mt-1.5 flex items-center gap-1">
                  <User size={11} />{selectedProject.clientName}
                </p>
              )}
            </div>

            {/* Settings */}
            <div className="bg-white rounded-2xl border border-violet-100 p-4 space-y-3">
              <h3 className="font-bold text-violet-900 text-sm flex items-center gap-2"><Calculator size={14} className="text-violet-500" />Configurações</h3>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1.5">Título da proposta</label>
                <input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
                  className="w-full border border-violet-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400" />
              </div>

              {[
                { key: "hourlyRate", label: "R$/hora", icon: Clock, type: "number" },
                { key: "area", label: "Área (m²)", icon: Ruler, type: "number" },
                { key: "discount", label: "Desconto (%)", icon: DollarSign, type: "number" },
                { key: "validDays", label: "Validade (dias)", icon: FileText, type: "number" },
              ].map(({ key, label, icon: Icon, type }) => (
                <div key={key}>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">{label}</label>
                  <div className="relative">
                    <Icon size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input type={type} value={form[key as BudgetField] ?? ""} min={0}
                      onChange={e => setForm(f => ({ ...f, [key]: key === "area" ? (e.target.value ? Number(e.target.value) : undefined) : Number(e.target.value) || 0 }))}
                      className="w-full border border-violet-200 rounded-xl pl-7 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400" />
                  </div>
                </div>
              ))}

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1.5">Condições gerais</label>
                <textarea value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} rows={5}
                  className="w-full border border-violet-200 rounded-xl px-3 py-2 text-xs text-slate-600 resize-none focus:outline-none focus:ring-2 focus:ring-violet-400" />
              </div>
            </div>

            {/* Gerar com IA */}
            <div className="bg-gradient-to-br from-violet-600 to-violet-700 rounded-2xl p-4 text-white">
              <div className="flex items-center gap-2 mb-2">
                <Sparkles size={14} />
                <p className="text-xs font-bold">Gerar orçamento com IA</p>
              </div>
              <p className="text-xs text-violet-100 mb-3">
                Usa os dados do projeto e do briefing para sugerir itens, horas e valores automaticamente.
              </p>
              <button onClick={generateWithAI} disabled={aiGenerating || !form.projectId}
                className="w-full flex items-center justify-center gap-2 px-3 py-2.5 bg-white text-violet-700 font-semibold text-xs rounded-xl hover:bg-violet-50 disabled:opacity-50 transition-all">
                {aiGenerating ? <><Loader2 size={13} className="animate-spin" />Gerando...</> : <><Sparkles size={13} />Gerar com IA</>}
              </button>
              {aiError && <p className="text-xs text-amber-200 mt-2">{aiError}</p>}
            </div>

            {/* Quick add */}
            <div className="bg-violet-50 border border-violet-100 rounded-2xl p-4">
              <p className="text-xs font-bold text-violet-700 mb-2">Adicionar por etapa</p>
              <div className="space-y-1.5">
                {[
                  ["Briefing", 8], ["Estudo Preliminar", 20], ["Anteprojeto", 40],
                  ["Projeto Executivo", 60], ["Visualização 3D", 24], ["Gerenciamento", 16],
                ].map(([cat, hrs]) => (
                  <button key={String(cat)} onClick={() => addHoursItem(String(cat), Number(hrs))}
                    className="w-full flex items-center justify-between px-3 py-2 bg-white border border-violet-200 rounded-xl hover:border-violet-400 hover:bg-violet-50 transition-all text-xs">
                    <span className="font-medium text-slate-700">{cat}</span>
                    <span className="text-violet-500 font-semibold">{hrs}h · {FMT(Number(hrs) * form.hourlyRate)}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right: items + totals */}
          <div className="col-span-2 space-y-4">
            {error && (
              <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-600 text-sm px-4 py-3 rounded-xl">
                <AlertCircle size={14} />{error}
              </div>
            )}

            <div className="bg-white rounded-2xl border border-violet-100 overflow-hidden">
              {/* Table header */}
              <div className="grid grid-cols-12 gap-2 px-4 py-3 bg-violet-50 border-b border-violet-100 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                <div className="col-span-3">Categoria</div>
                <div className="col-span-4">Descrição</div>
                <div className="col-span-1 text-center">Qtd</div>
                <div className="col-span-1 text-center">Un</div>
                <div className="col-span-2 text-right">R$/Un</div>
                <div className="col-span-1 text-right">Total</div>
              </div>

              {/* Items */}
              <div className="divide-y divide-violet-50">
                {form.items.length === 0 ? (
                  <div className="text-center py-12">
                    <Calculator size={32} className="text-violet-200 mx-auto mb-3" />
                    <p className="text-slate-400 text-sm mb-3">Nenhum item adicionado</p>
                    <p className="text-xs text-slate-400">Use os atalhos à esquerda ou clique em &quot;Adicionar item&quot;</p>
                  </div>
                ) : (
                  form.items.map((item, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-2 px-4 py-2.5 items-center hover:bg-violet-50/50 group">
                      <div className="col-span-3">
                        <select value={item.category} onChange={e => setItem(idx, "category", e.target.value)}
                          className="w-full appearance-none border border-violet-100 rounded-lg px-2 py-1.5 text-xs bg-white focus:outline-none focus:ring-1 focus:ring-violet-400">
                          {CATEGORIES.map(c => <option key={c}>{c}</option>)}
                        </select>
                      </div>
                      <div className="col-span-4">
                        <input value={item.description} onChange={e => setItem(idx, "description", e.target.value)}
                          placeholder="Descrição..."
                          className="w-full border border-violet-100 rounded-lg px-2 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-violet-400" />
                      </div>
                      <div className="col-span-1">
                        <input type="number" value={item.qty} min={0} step={0.5}
                          onChange={e => setItem(idx, "qty", e.target.value)}
                          className="w-full border border-violet-100 rounded-lg px-1.5 py-1.5 text-xs text-center focus:outline-none focus:ring-1 focus:ring-violet-400" />
                      </div>
                      <div className="col-span-1">
                        <select value={item.unit} onChange={e => setItem(idx, "unit", e.target.value)}
                          className="w-full border border-violet-100 rounded-lg px-1.5 py-1.5 text-xs bg-white focus:outline-none focus:ring-1 focus:ring-violet-400">
                          {UNITS.map(u => <option key={u}>{u}</option>)}
                        </select>
                      </div>
                      <div className="col-span-2">
                        <input type="number" value={item.unitPrice} min={0}
                          onChange={e => setItem(idx, "unitPrice", e.target.value)}
                          className="w-full border border-violet-100 rounded-lg px-2 py-1.5 text-xs text-right focus:outline-none focus:ring-1 focus:ring-violet-400" />
                      </div>
                      <div className="col-span-1 flex items-center justify-end gap-1">
                        <span className="text-xs font-bold text-violet-700">{FMT(item.qty * item.unitPrice)}</span>
                        <button onClick={() => removeItem(idx)} className="opacity-0 group-hover:opacity-100 ml-1 text-slate-300 hover:text-red-500 transition-all">
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="px-4 py-3 border-t border-violet-100">
                <button onClick={addItem} className="flex items-center gap-2 text-xs font-semibold text-violet-600 hover:text-violet-800 transition-colors">
                  <Plus size={13} /> Adicionar item manualmente
                </button>
              </div>
            </div>

            {/* Totals */}
            {form.items.length > 0 && (
              <div className="bg-white rounded-2xl border border-violet-100 p-5">
                <div className="flex items-start justify-between gap-8">
                  <div className="flex gap-6 text-sm text-slate-500">
                    {totalHours > 0 && <span>Total de horas: <strong className="text-violet-700">{FMT_N(totalHours)}h</strong></span>}
                    {form.area && <span>R$/m²: <strong className="text-violet-700">{FMT(total / form.area)}</strong></span>}
                    {form.area && totalHours > 0 && <span>h/m²: <strong className="text-violet-700">{(totalHours / form.area).toFixed(1)}</strong></span>}
                  </div>
                  <div className="text-right space-y-1.5 flex-shrink-0">
                    <div className="flex justify-between gap-8 text-sm">
                      <span className="text-slate-500">Subtotal</span>
                      <span className="font-semibold text-slate-700">{FMT(subtotal)}</span>
                    </div>
                    {form.discount > 0 && (
                      <div className="flex justify-between gap-8 text-sm text-green-600">
                        <span>Desconto ({form.discount}%)</span>
                        <span>-{FMT(discountAmt)}</span>
                      </div>
                    )}
                    <div className="flex justify-between gap-8 font-black text-lg border-t border-violet-100 pt-2">
                      <span className="text-violet-900">Total</span>
                      <span className="text-violet-700">{FMT(total)}</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Actions */}
            <div className="flex gap-3">
              <button onClick={() => setShowPreview(true)} disabled={form.items.length === 0}
                className="flex items-center gap-2 px-5 py-3 border border-violet-200 text-violet-600 text-sm font-semibold rounded-xl hover:bg-violet-50 disabled:opacity-40">
                <Eye size={14} /> Prévia & PDF
              </button>
              <button onClick={save} disabled={saving || form.items.length === 0 || !form.projectId}
                className="flex-1 flex items-center justify-center gap-2 py-3 bg-violet-600 hover:bg-violet-700 disabled:bg-violet-400 text-white text-sm font-semibold rounded-xl shadow-sm transition-all">
                {saving ? <Loader2 size={14} className="animate-spin" /> : saved ? <Check size={14} /> : <FileText size={14} />}
                {saved ? "Proposta salva!" : "Salvar proposta"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── LIST ── */}
      {view === "list" && (
        <div className="space-y-3">
          {proposals.length === 0 ? (
            <div className="text-center py-20 bg-white rounded-2xl border border-violet-100">
              <FileText size={40} className="text-violet-200 mx-auto mb-4" />
              <p className="text-slate-400 mb-3">Nenhuma proposta salva ainda</p>
              <button onClick={() => setView("editor")} className="bg-violet-600 text-white text-sm font-semibold px-5 py-2.5 rounded-xl hover:bg-violet-700">
                Criar primeira proposta
              </button>
            </div>
          ) : (
            proposals.map(prop => {
              const stCfg = STATUS_CFG[prop.status] ?? STATUS_CFG.draft;
              return (
                <div key={prop.id} className="bg-white rounded-2xl border border-violet-100 p-5 hover:border-violet-300 transition-all">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-3 mb-1">
                        <h3 className="font-bold text-violet-900 truncate">{prop.title}</h3>
                        <span className={`text-xs font-semibold px-2.5 py-1 rounded-full flex-shrink-0 ${stCfg.color}`}>{stCfg.label}</span>
                      </div>
                      <p className="text-sm text-slate-400">{prop.project?.name} · {prop.project?.clientName}</p>
                      <p className="text-xs text-slate-400 mt-1">{new Date(prop.createdAt).toLocaleDateString("pt-BR")} · {prop.items?.length ?? 0} itens</p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="text-xl font-black text-violet-700">{FMT(prop.total)}</p>
                      <p className="text-xs text-slate-400">{prop.discount > 0 ? `${prop.discount}% desc.` : "sem desconto"}</p>
                    </div>
                  </div>
                  <div className="flex gap-2 mt-4 pt-4 border-t border-violet-50">
                    {["draft", "sent", "accepted", "rejected"].map(s => (
                      <button key={s} onClick={() => updateStatus(prop.id, s)}
                        className={`text-xs px-3 py-1.5 rounded-xl font-medium border transition-all ${prop.status === s ? STATUS_CFG[s].color + " border-transparent" : "border-slate-200 text-slate-500 hover:border-violet-300"}`}>
                        {STATUS_CFG[s].label}
                      </button>
                    ))}
                    <div className="flex-1" />
                    <button onClick={() => { setForm({ ...DEFAULT_FORM, ...prop, items: prop.items ?? [] }); setView("editor"); }}
                      className="text-xs text-violet-500 hover:text-violet-700 font-semibold px-3 py-1.5 border border-violet-200 rounded-xl hover:bg-violet-50">
                      Duplicar
                    </button>
                    <button onClick={() => deleteProposal(prop.id)} className="text-xs text-red-400 hover:text-red-600 px-3 py-1.5 border border-red-100 rounded-xl hover:bg-red-50">
                      Excluir
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
