"use client";
import { useEffect, useRef, useState } from "react";
import {
  X, Plus, Trash2, Loader2, AlertCircle, ChevronDown, Eye,
  Check, FileText, Clock, Ruler, DollarSign, Sparkles, Download,
  Building2, User, TrendingUp, LockKeyhole
} from "lucide-react";
import { api, type Project } from "../lib/api-client";

const FMT = (v: number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(v);
const FMT_N = (v: number) => new Intl.NumberFormat("pt-BR").format(v);
const CATS = ["Briefing","Estudo Preliminar","Anteprojeto","Projeto Executivo","Detalhamento","Visualização 3D","Gerenciamento","Outros"];
const UNITS = ["h","m²","vb","un","conj"];

export interface BudgetProposalItem { category: string; description: string; unit: string; qty: number; unitPrice: number; }
interface Form {
  title: string; projectId: string; area?: number; hourlyRate: number;
  discount: number; indirectCostPct: number; taxPct: number; riskReservePct: number;
  estimatedCost: number; validDays: number; notes: string; items: BudgetProposalItem[];
}

export interface EditableBudgetProposal {
  id: string;
  title: string;
  projectId: string;
  area?: number | null;
  hourlyRate: number;
  discount: number;
  indirectCostPct: number;
  taxPct: number;
  riskReservePct: number;
  estimatedCost: number;
  validDays: number;
  notes?: string | null;
  aiGenerated: boolean;
  createdAt: string;
  items: BudgetProposalItem[];
}

export type BudgetDialogMode = "create" | "view" | "edit" | "duplicate";

type NumericFormKey = "hourlyRate" | "area" | "discount" | "indirectCostPct" | "taxPct" | "riskReservePct" | "estimatedCost" | "validDays";

interface AIBudgetResult {
  title?: string;
  notes?: string;
  items?: Array<Partial<BudgetProposalItem>>;
}

interface AIBudgetResponse {
  result?: AIBudgetResult;
  error?: string;
}

const BLANK_ITEM = (rate = 200): BudgetProposalItem =>
  ({ category: "Projeto Executivo", description: "", unit: "h", qty: 1, unitPrice: rate });

const DEFAULT: Form = {
  title: "Proposta de Honorários Profissionais", projectId: "",
  hourlyRate: 200, discount: 0, indirectCostPct: 0, taxPct: 0,
  riskReservePct: 0, estimatedCost: 0, validDays: 30,
  notes: "• Valores válidos por {validDays} dias a partir da emissão.\n• Forma de pagamento: a combinar.\n• Não inclui taxas de ART/RRT, aprovações, ensaios ou materiais.\n• Revisões além do contratado podem gerar cobranças adicionais.",
  items: [],
};

// ── Preview (printed proposal) ────────────────────────────────────────────────
function ProposalPreview({ form, project, studioName, proposalDate, onClose }: {
  form: Form; project: Project | null; studioName: string; proposalDate?: string; onClose: () => void;
}) {
  const documentRef = useRef<HTMLDivElement>(null);
  const [generatingPdf, setGeneratingPdf] = useState(false);
  const [pdfError, setPdfError] = useState("");
  const [documentDate] = useState(() => proposalDate ? new Date(proposalDate) : new Date());
  const sub = form.items.reduce((s, i) => s + i.qty * i.unitPrice, 0);
  const afterDiscount = sub * (1 - form.discount / 100);
  const total = afterDiscount * (1 + (form.indirectCostPct + form.taxPct + form.riskReservePct) / 100);
  const totalHours = form.items.filter(i => i.unit === "h").reduce((s, i) => s + i.qty, 0);
  const profit = total - form.estimatedCost;
  const margin = total > 0 ? Math.round((profit / total) * 100) : 0;
  const today = documentDate.toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" });

  const grouped = form.items.reduce<Record<string, BudgetProposalItem[]>>((acc, item) => {
    (acc[item.category] ??= []).push(item); return acc;
  }, {});

  const downloadPdf = async () => {
    if (!documentRef.current || generatingPdf) return;
    setGeneratingPdf(true);
    setPdfError("");
    try {
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
        import("html2canvas"),
        import("jspdf"),
      ]);
      const sourceRoot = documentRef.current;
      const canvas = await html2canvas(documentRef.current, {
        backgroundColor: "#ffffff",
        logging: false,
        scale: 2,
        useCORS: true,
        onclone: (clonedDocument) => {
          const clonedRoot = clonedDocument.querySelector<HTMLElement>("[data-proposal-document]");
          if (!clonedRoot) return;

          const colorCanvas = clonedDocument.createElement("canvas");
          colorCanvas.width = 1;
          colorCanvas.height = 1;
          const colorContext = colorCanvas.getContext("2d", { willReadFrequently: true });
          const toRgba = (value: string) => {
            if (!colorContext || value === "transparent") return value;
            colorContext.clearRect(0, 0, 1, 1);
            colorContext.fillStyle = "#000000";
            colorContext.fillStyle = value;
            colorContext.fillRect(0, 0, 1, 1);
            const [red, green, blue, alpha] = colorContext.getImageData(0, 0, 1, 1).data;
            return `rgba(${red}, ${green}, ${blue}, ${alpha / 255})`;
          };

          const sources = [sourceRoot, ...Array.from(sourceRoot.querySelectorAll<HTMLElement>("*"))];
          const clones = [clonedRoot, ...Array.from(clonedRoot.querySelectorAll<HTMLElement>("*"))];
          const colorProperties = [
            "color",
            "background-color",
            "border-top-color",
            "border-right-color",
            "border-bottom-color",
            "border-left-color",
            "outline-color",
            "text-decoration-color",
            "fill",
            "stroke",
          ] as const;

          sources.forEach((source, index) => {
            const clone = clones[index];
            if (!clone) return;
            const computed = window.getComputedStyle(source);
            for (const property of computed) {
              const value = computed.getPropertyValue(property);
              if (/^\s*(?:oklch|oklab|lab|lch)\(/i.test(value)) {
                clone.style.setProperty(property, toRgba(value), "important");
              }
            }
            colorProperties.forEach((property) => {
              const value = computed.getPropertyValue(property);
              if (value && value !== "none") clone.style.setProperty(property, toRgba(value), "important");
            });
            clone.style.setProperty("box-shadow", "none", "important");
            clone.style.setProperty("text-shadow", "none", "important");
          });
        },
      });
      const pdf = new jsPDF({ format: "a4", orientation: "portrait", unit: "mm" });
      const margin = 8;
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const printableWidth = pageWidth - margin * 2;
      const printableHeight = pageHeight - margin * 2;
      const sourcePageHeight = Math.floor(canvas.width * printableHeight / printableWidth);
      const rootRect = sourceRoot.getBoundingClientRect();
      const safeBreaks = Array.from(sourceRoot.querySelectorAll<HTMLElement>("[data-pdf-section]"))
        .map((element) => Math.round(
          (element.getBoundingClientRect().top - rootRect.top) * canvas.height / rootRect.height,
        ))
        .filter((position) => position > 0 && position < canvas.height)
        .sort((a, b) => a - b);
      const pageSegments: Array<{ start: number; height: number }> = [];
      let segmentStart = 0;
      while (segmentStart < canvas.height) {
        if (canvas.height - segmentStart <= sourcePageHeight) {
          pageSegments.push({ start: segmentStart, height: canvas.height - segmentStart });
          break;
        }
        const maximumEnd = Math.min(segmentStart + sourcePageHeight, canvas.height);
        const safeEnd = safeBreaks.filter((position) => (
          position > segmentStart + sourcePageHeight * 0.45 && position <= maximumEnd
        )).at(-1);
        const segmentEnd = safeEnd ?? maximumEnd;
        pageSegments.push({ start: segmentStart, height: segmentEnd - segmentStart });
        segmentStart = segmentEnd;
      }

      pageSegments.forEach(({ start, height }, page) => {
        if (page > 0) pdf.addPage();
        const pageCanvas = document.createElement("canvas");
        pageCanvas.width = canvas.width;
        pageCanvas.height = height;
        const context = pageCanvas.getContext("2d");
        if (!context) throw new Error("Não foi possível preparar a página do PDF.");
        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
        context.drawImage(canvas, 0, start, canvas.width, height, 0, 0, canvas.width, height);
        const renderedHeight = height * printableWidth / canvas.width;
        pdf.addImage(pageCanvas.toDataURL("image/png"), "PNG", margin, margin, printableWidth, renderedHeight, undefined, "FAST");
      });

      const filename = form.title
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-zA-Z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .toLowerCase() || "proposta";
      pdf.save(`${filename}.pdf`);
    } catch (reason) {
      setPdfError(reason instanceof Error ? reason.message : "Não foi possível gerar o PDF.");
    } finally {
      setGeneratingPdf(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 z-[70] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full max-w-2xl rounded-t-3xl sm:rounded-2xl shadow-2xl max-h-[96dvh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3 sm:py-4 border-b border-slate-200 flex-shrink-0">
          <h2 className="font-bold text-slate-800">Prévia da Proposta</h2>
          <div className="flex gap-2">
            <button onClick={() => void downloadPdf()} disabled={generatingPdf}
              className="min-h-11 flex items-center gap-2 text-sm font-semibold text-[#d94100] border border-[#FF4D00]/30 px-3 sm:px-4 py-2 rounded-xl hover:bg-[#fff4ed] disabled:opacity-50">
              {generatingPdf ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />} Baixar PDF
            </button>
            <button aria-label="Fechar prévia" onClick={onClose} className="w-11 h-11 flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-50"><X size={18} /></button>
          </div>
        </div>

        {pdfError && <p className="border-b border-red-200 bg-red-50 px-6 py-2 text-xs text-red-600">{pdfError}</p>}
        <div className="flex-1 overflow-y-auto">
          <div ref={documentRef} data-proposal-document className="bg-white">
          <div className="bg-[#111111] px-5 sm:px-10 py-6 sm:py-8 text-white">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-5">
              <div>
                <div className="flex items-center gap-2.5 mb-4">
                  <div className="w-9 h-9 bg-white/20 rounded-xl flex items-center justify-center">
                    <Building2 size={18} className="text-white" />
                  </div>
                  <span className="font-black text-xl">{studioName}</span>
                </div>
                <h1 className="text-2xl font-black leading-tight mb-1">{form.title}</h1>
                <p className="text-slate-300 text-sm">Proposta Técnica e Comercial</p>
              </div>
              <div className="text-left sm:text-right text-sm text-slate-300 space-y-1">
                <p>Data: <span className="text-white font-semibold">{today}</span></p>
                <p>Validade: <span className="text-white font-semibold">{form.validDays} dias</span></p>
                <div className="mt-3 bg-white/15 rounded-xl px-3 py-2">
                  <p className="text-xs text-slate-300">TOTAL</p>
                  <p className="text-2xl font-black">{FMT(total)}</p>
                  {form.estimatedCost > 0 && (
                    <p className={`text-xs mt-0.5 ${margin >= 20 ? "text-green-300" : "text-amber-300"}`}>
                      Margem: {margin}%
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="px-4 sm:px-10 py-6 sm:py-8 space-y-7">
            {/* Dados */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
              <div className="bg-slate-50 rounded-xl p-4">
                <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <Building2 size={12} className="text-[#FF4D00]" /> Projeto
                </p>
                <p className="font-bold text-slate-800">{project?.name ?? "—"}</p>
                {form.area && <p className="text-sm text-slate-500">Área: {FMT_N(form.area)}m²</p>}
                <p className="text-sm text-slate-500 capitalize">{project?.type ?? ""}</p>
              </div>
              <div className="bg-slate-50 rounded-xl p-4">
                <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <User size={12} className="text-[#FF4D00]" /> Cliente
                </p>
                <p className="font-bold text-slate-800">{project?.clientName ?? "—"}</p>
              </div>
            </div>

            {/* Itens por categoria */}
            <div>
              <div className="flex items-center gap-2 mb-4">
                <div className="w-1 h-5 bg-[#FF4D00] rounded-full" />
                <h2 className="font-bold text-slate-800">Escopo dos Serviços</h2>
              </div>
              <div className="space-y-3">
                {Object.entries(grouped).map(([cat, catItems]) => {
                  const catTotal = catItems.reduce((s, i) => s + i.qty * i.unitPrice, 0);
                  return (
                    <div key={cat} data-pdf-section className="border border-slate-200 rounded-xl overflow-hidden">
                      <div className="bg-[#fff4ed] px-4 py-2.5 flex justify-between">
                        <span className="text-sm font-bold text-slate-900">{cat}</span>
                        <span className="text-sm font-bold text-[#d94100]">{FMT(catTotal)}</span>
                      </div>
                       <table className="block sm:table w-full text-sm">
                         <tbody className="block sm:table-row-group">
                          {catItems.map((item, i) => (
                            <tr key={i} className="grid grid-cols-2 sm:table-row border-t border-slate-100 px-4 py-3 sm:p-0 gap-1 sm:gap-0">
                              <td className="block sm:table-cell col-span-2 sm:px-4 sm:py-2.5 text-slate-700">{item.description || item.category}</td>
                              <td className="block sm:table-cell sm:px-4 sm:py-2.5 sm:text-center text-slate-500 sm:w-24">{FMT_N(item.qty)} {item.unit}</td>
                              <td className="hidden sm:table-cell px-4 py-2.5 text-right text-slate-500 w-28">{FMT(item.unitPrice)}/{item.unit}</td>
                              <td className="block sm:table-cell sm:px-4 sm:py-2.5 text-right font-semibold text-slate-800 sm:w-32">{FMT(item.qty * item.unitPrice)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Totais */}
            <div data-pdf-section className="flex flex-col sm:flex-row gap-6 justify-between">
              {(totalHours > 0 || form.area) && (
                <div className="bg-[#fff4ed] rounded-xl border border-[#FF4D00]/15 p-4 flex-1 space-y-2">
                  <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Resumo Técnico</p>
                  {totalHours > 0 && <div className="flex justify-between text-sm"><span className="text-slate-500 flex items-center gap-1.5"><Clock size={12} />Total de horas</span><strong>{FMT_N(totalHours)}h</strong></div>}
                  {form.area && totalHours > 0 && <div className="flex justify-between text-sm"><span className="text-slate-500 flex items-center gap-1.5"><Ruler size={12} />h/m²</span><strong>{(totalHours / form.area).toFixed(1)}</strong></div>}
                  {form.area && <div className="flex justify-between text-sm"><span className="text-slate-500 flex items-center gap-1.5"><DollarSign size={12} />R$/m²</span><strong>{FMT(total / form.area)}</strong></div>}
                </div>
              )}
              <div className="space-y-2 sm:min-w-52">
                <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Valores</p>
                <div className="flex justify-between text-sm py-1.5 border-b border-slate-100"><span className="text-slate-500">Subtotal</span><span className="font-semibold">{FMT(sub)}</span></div>
                {form.discount > 0 && <div className="flex justify-between text-sm py-1.5 border-b border-slate-100 text-green-600"><span>Desconto ({form.discount}%)</span><span>-{FMT(sub * form.discount / 100)}</span></div>}
                {form.indirectCostPct > 0 && <div className="flex justify-between text-sm py-1.5 border-b border-slate-100 text-slate-500"><span>Custos indiretos ({form.indirectCostPct}%)</span><span>+{FMT(afterDiscount * form.indirectCostPct / 100)}</span></div>}
                {form.taxPct > 0 && <div className="flex justify-between text-sm py-1.5 border-b border-slate-100 text-slate-500"><span>Impostos ({form.taxPct}%)</span><span>+{FMT(afterDiscount * form.taxPct / 100)}</span></div>}
                {form.riskReservePct > 0 && <div className="flex justify-between text-sm py-1.5 border-b border-slate-100 text-slate-500"><span>Reserva de risco ({form.riskReservePct}%)</span><span>+{FMT(afterDiscount * form.riskReservePct / 100)}</span></div>}
                <div className="flex justify-between font-black text-lg pt-1"><span>Total</span><span className="text-[#d94100]">{FMT(total)}</span></div>
              </div>
            </div>

            {/* Condições */}
            {form.notes && (
              <div data-pdf-section className="border-t border-slate-200 pt-6">
                <div className="flex items-center gap-2 mb-3"><div className="w-1 h-5 bg-[#FF4D00] rounded-full" /><h2 className="font-bold text-slate-800">Condições Gerais</h2></div>
                <div className="bg-slate-50 rounded-xl p-4 border border-slate-100">
                  <pre className="text-sm text-slate-600 whitespace-pre-wrap font-sans leading-relaxed">
                    {form.notes.replace("{validDays}", String(form.validDays))}
                  </pre>
                </div>
              </div>
            )}

            {/* Assinaturas */}
            <div data-pdf-section className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-8 mt-4">
              {[studioName, project?.clientName ?? "Cliente"].map(name => (
                <div key={name}>
                  <div className="border-t-2 border-slate-300 pt-3 mt-12">
                    <p className="text-sm font-semibold text-slate-700">{name}</p>
                    <p className="text-xs text-slate-400">Assinatura e data</p>
                  </div>
                </div>
              ))}
            </div>
            <p className="text-center text-xs text-slate-400">Documento gerado via Canonê · {today}</p>
          </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Main Dialog ───────────────────────────────────────────────────────────────

interface Props {
  onClose: () => void;
  initialProjectId?: string;
  canUseAI: boolean;
  onUpgrade: () => void;
  mode?: BudgetDialogMode;
  proposal?: EditableBudgetProposal;
  onSaved?: () => void;
}

function proposalToForm(proposal: EditableBudgetProposal): Form {
  return {
    title: proposal.title,
    projectId: proposal.projectId,
    area: proposal.area ?? undefined,
    hourlyRate: proposal.hourlyRate,
    discount: proposal.discount,
    indirectCostPct: proposal.indirectCostPct,
    taxPct: proposal.taxPct,
    riskReservePct: proposal.riskReservePct,
    estimatedCost: proposal.estimatedCost,
    validDays: proposal.validDays,
    notes: proposal.notes ?? "",
    items: proposal.items.map(({ category, description, unit, qty, unitPrice }) => ({
      category,
      description,
      unit,
      qty,
      unitPrice,
    })),
  };
}

export default function BudgetDialog({
  onClose,
  initialProjectId,
  canUseAI,
  onUpgrade,
  mode = "create",
  proposal,
  onSaved,
}: Props) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [form, setForm] = useState<Form>(() => proposal
    ? proposalToForm(proposal)
    : { ...DEFAULT, projectId: initialProjectId ?? "" });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [aiGenerating, setAiGenerating] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [error, setError] = useState("");
  const [aiError, setAiError] = useState("");
  const [aiGenerated, setAiGenerated] = useState(proposal?.aiGenerated ?? false);
  const [studioName, setStudioName] = useState("Meu Estúdio");
  const [tab, setTab] = useState<"itens" | "config">("itens");

  const project = projects.find(p => p.id === form.projectId) ?? null;
  const sub = form.items.reduce((s, i) => s + i.qty * i.unitPrice, 0);
  const afterDiscount = sub * (1 - form.discount / 100);
  const total = afterDiscount * (1 + (form.indirectCostPct + form.taxPct + form.riskReservePct) / 100);
  const totalHours = form.items.filter(i => i.unit === "h").reduce((s, i) => s + i.qty, 0);
  const profit = total - form.estimatedCost;
  const margin = total > 0 ? Math.round((profit / total) * 100) : 0;

  useEffect(() => {
    Promise.all([api.projects.list(), fetch("/api/studio").then(r => r.json()).catch(() => null)])
      .then(([ps, studio]) => {
        setProjects(ps);
        if (studio?.name) setStudioName(studio.name);
        if (ps[0]) setForm(f => f.projectId ? f : ({ ...f, projectId: ps[0].id }));
      })
      .finally(() => setLoading(false));
  }, []);

  const setItem = (idx: number, key: keyof BudgetProposalItem, val: string | number) => {
    setForm(f => ({
      ...f,
      items: f.items.map((it, i) => i === idx ? { ...it, [key]: key === "qty" || key === "unitPrice" ? Number(val) : val } : it),
    }));
  };

  const addItem = () => setForm(f => ({ ...f, items: [...f.items, BLANK_ITEM(f.hourlyRate)] }));
  const removeItem = (idx: number) => setForm(f => ({ ...f, items: f.items.filter((_, i) => i !== idx) }));

  const addQuickItem = (cat: string, hrs: number) =>
    setForm(f => ({ ...f, items: [...f.items, { category: cat, description: cat, unit: "h", qty: hrs, unitPrice: f.hourlyRate }] }));

  const generateAI = async () => {
    if (!canUseAI) return onUpgrade();
    if (!form.projectId) return setAiError("Selecione um projeto primeiro.");
    setAiGenerating(true); setAiError("");
    try {
      const res = await fetch("/api/ai", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "generate_budget", projectId: form.projectId,
          context: { area: form.area, hourlyRate: form.hourlyRate, projectType: project?.type },
        }),
      });
      const data = await res.json() as AIBudgetResponse;
      if (!res.ok) throw new Error(data.error ?? "Erro na IA");
      const r = data.result;
      if (!r) throw new Error("A IA não retornou um orçamento válido.");
      setForm(f => ({
        ...f,
        title: r.title ?? f.title,
        notes: r.notes ? r.notes.replace("{validDays}", String(f.validDays)) : f.notes,
        items: Array.isArray(r.items) ? r.items.map((i) => ({
          category: i.category ?? "Projeto Executivo", description: i.description ?? "",
          unit: i.unit ?? "h", qty: Number(i.qty) || 0, unitPrice: Number(i.unitPrice) || 0,
        })) : f.items,
      }));
      setAiGenerated(true);
    } catch (reason: unknown) { setAiError(reason instanceof Error ? reason.message : "Erro na IA"); }
    finally { setAiGenerating(false); }
  };

  const save = async () => {
    if (!form.projectId || form.items.length === 0) return setError("Selecione um projeto e adicione itens.");
    setSaving(true); setError("");
    try {
      const editingExisting = mode === "edit" && proposal;
      const response = await fetch(editingExisting ? `/api/budget/${proposal.id}` : "/api/budget", {
        method: editingExisting ? "PATCH" : "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, aiGenerated }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({})) as { error?: string };
        throw new Error(data.error ?? "Não foi possível salvar a proposta.");
      }
      onSaved?.();
      setSaved(true); setTimeout(() => setSaved(false), 3000);
    } catch (reason: unknown) { setError(reason instanceof Error ? reason.message : "Erro ao salvar a proposta."); }
    finally { setSaving(false); }
  };

  if (loading) return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center">
      <Loader2 size={28} className="animate-spin text-violet-400" />
    </div>
  );

  if (mode === "view") {
    return (
      <ProposalPreview
        form={form}
        project={project}
        studioName={studioName}
        proposalDate={proposal?.createdAt}
        onClose={onClose}
      />
    );
  }

  return (
    <>
      {showPreview && (
        <ProposalPreview form={form} project={project} studioName={studioName} proposalDate={proposal?.createdAt}
          onClose={() => setShowPreview(false)} />
      )}

      <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
        <div className="bg-white rounded-t-3xl sm:rounded-2xl w-full max-w-6xl h-[96dvh] sm:h-auto sm:max-h-[95vh] flex flex-col shadow-2xl overflow-hidden">

          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-4 sm:px-6 py-3 sm:py-4 border-b border-violet-100 flex-shrink-0">
            <div className="min-w-0">
              <h2 className="font-bold text-violet-900 text-lg">
                {mode === "edit" ? "Editar proposta" : mode === "duplicate" ? "Duplicar proposta" : "Calculadora de Orçamento"}
              </h2>
              <p className="hidden sm:block text-xs text-slate-400">
                {mode === "edit" ? "Revise os dados e salve as alterações" : "Crie propostas profissionais para seus clientes"}
              </p>
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <button onClick={() => setShowPreview(true)} disabled={form.items.length === 0}
                className="min-h-11 flex flex-1 sm:flex-none items-center justify-center gap-1.5 text-sm font-semibold text-violet-600 border border-violet-200 px-3 py-2 rounded-xl hover:bg-violet-50 disabled:opacity-40">
                <Eye size={14} /> Prévia
              </button>
              <button onClick={save} disabled={saving || form.items.length === 0}
                className="min-h-11 flex flex-1 sm:flex-none items-center justify-center gap-1.5 text-sm font-semibold text-white bg-violet-600 px-4 py-2 rounded-xl hover:bg-violet-700 disabled:bg-violet-400">
                {saving ? <Loader2 size={14} className="animate-spin" /> : saved ? <Check size={14} /> : <FileText size={14} />}
                {saved ? "Salvo!" : mode === "edit" ? "Salvar alterações" : "Salvar"}
              </button>
              <button aria-label="Fechar orçamento" onClick={onClose} className="w-11 h-11 flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-600 hover:bg-violet-50"><X size={18} /></button>
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto md:overflow-hidden flex flex-col md:flex-row">
            {/* Sidebar config */}
            <div className="w-full md:w-64 border-b md:border-b-0 md:border-r border-violet-100 flex flex-col overflow-visible md:overflow-y-auto flex-shrink-0 p-4 space-y-4">

              {/* Project selector */}
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1.5">Projeto</label>
                <div className="relative">
                  <select value={form.projectId} onChange={e => setForm(f => ({ ...f, projectId: e.target.value }))}
                    className="w-full min-h-12 appearance-none border border-violet-200 rounded-xl px-3 py-2.5 text-base sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-violet-400 pr-7">
                    <option value="">Selecione...</option>
                    {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                  <ChevronDown size={13} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                </div>
                {project && <p className="text-xs text-slate-400 mt-1">{project.clientName}</p>}
              </div>

              {/* Tabs */}
              <div className="flex bg-violet-50 rounded-xl p-1">
                {(["itens","config"] as const).map(t => (
                  <button key={t} onClick={() => setTab(t)}
                    className={`flex-1 min-h-11 py-1.5 rounded-lg text-xs font-semibold transition-all ${tab===t?"bg-white text-violet-700 shadow-sm":"text-slate-500"}`}>
                    {t === "itens" ? "Atalhos" : "Config"}
                  </button>
                ))}
              </div>

              {tab === "itens" ? (
                <>
                  {/* AI button */}
                  <div className="bg-gradient-to-br from-violet-600 to-violet-700 rounded-xl p-3 text-white">
                    <div className="flex items-center gap-1.5 mb-1.5">
                      <Sparkles size={13} /><p className="text-xs font-bold">Gerar com IA</p>
                    </div>
                    <p className="text-xs text-violet-200 mb-2.5">Usa dados do projeto e briefing para sugerir itens e valores.</p>
                    <button onClick={canUseAI ? generateAI : onUpgrade} disabled={canUseAI && (aiGenerating || !form.projectId)}
                      className="w-full min-h-11 flex items-center justify-center gap-1.5 px-3 py-2 bg-white text-violet-700 font-semibold text-xs rounded-lg hover:bg-violet-50 disabled:opacity-50">
                      {aiGenerating ? <Loader2 size={12} className="animate-spin" /> : canUseAI ? <Sparkles size={12} /> : <LockKeyhole size={12} />}
                      {aiGenerating ? "Gerando..." : canUseAI ? "Gerar orçamento" : "Disponível no plano Pro IA"}
                    </button>
                    {aiError && <p className="text-xs text-amber-300 mt-1.5">{aiError}</p>}
                  </div>

                  {/* Quick add */}
                  <div>
                    <p className="text-xs font-bold text-violet-700 mb-2">Adicionar por etapa</p>
                    <div className="space-y-1.5">
                      {[["Briefing",8],["Estudo Preliminar",20],["Anteprojeto",40],["Projeto Executivo",60],["Visualização 3D",24],["Gerenciamento",16]].map(([cat, hrs]) => (
                        <button key={String(cat)} onClick={() => addQuickItem(String(cat), Number(hrs))}
                          className="w-full min-h-11 flex items-center justify-between px-3 py-1.5 bg-violet-50 border border-violet-100 rounded-lg hover:border-violet-300 transition-all text-xs">
                          <span className="font-medium text-slate-600">{cat}</span>
                          <span className="text-violet-500">{hrs}h · {FMT(Number(hrs) * form.hourlyRate)}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              ) : (
                /* Config panel */
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1">Título</label>
                    <input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
                      className="w-full min-h-11 border border-violet-200 rounded-xl px-3 py-2 text-base sm:text-xs focus:outline-none focus:ring-2 focus:ring-violet-400" />
                  </div>
                  {([
                    { key: "hourlyRate", label: "R$/hora", icon: Clock },
                    { key: "area", label: "Área (m²)", icon: Ruler },
                    { key: "discount", label: "Desconto (%)", icon: DollarSign },
                    { key: "indirectCostPct", label: "Custos indiretos (%)", icon: TrendingUp },
                    { key: "taxPct", label: "Impostos (%)", icon: TrendingUp },
                    { key: "riskReservePct", label: "Reserva risco (%)", icon: TrendingUp },
                    { key: "estimatedCost", label: "Custo interno (R$)", icon: DollarSign },
                    { key: "validDays", label: "Validade (dias)", icon: FileText },
                  ] satisfies Array<{ key: NumericFormKey; label: string; icon: typeof Clock }>).map(({ key, label, icon: Icon }) => (
                    <div key={key}>
                      <label className="block text-xs font-semibold text-slate-500 mb-1">{label}</label>
                      <div className="relative">
                        <Icon size={11} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input type="number" min={0} value={form[key] ?? ""}
                          onChange={e => setForm(f => ({ ...f, [key]: key === "area" ? (e.target.value ? Number(e.target.value) : undefined) : Number(e.target.value) || 0 }))}
                          className="w-full min-h-11 border border-violet-200 rounded-xl pl-7 pr-3 py-2 text-base sm:text-xs focus:outline-none focus:ring-2 focus:ring-violet-400" />
                      </div>
                    </div>
                  ))}
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1">Condições gerais</label>
                    <textarea value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} rows={4}
                      className="w-full border border-violet-200 rounded-xl px-3 py-2 text-base sm:text-xs resize-none focus:outline-none focus:ring-2 focus:ring-violet-400" />
                  </div>
                </div>
              )}
            </div>

            {/* Main items area */}
            <div className="flex-1 min-h-[45dvh] md:min-h-0 flex flex-col overflow-hidden">
              {error && (
                <div className="flex items-center gap-2 bg-red-50 border-b border-red-200 text-red-600 text-sm px-5 py-3">
                  <AlertCircle size={14} />{error}
                </div>
              )}

              {/* Table header */}
              <div className="hidden min-[1100px]:grid min-[1100px]:grid-cols-[minmax(7rem,3fr)_minmax(10rem,4fr)_3.25rem_3.25rem_minmax(6.5rem,1.5fr)_minmax(9rem,1.7fr)] gap-2 px-5 py-3 bg-violet-50 border-b border-violet-100 text-xs font-semibold text-slate-500 uppercase tracking-wider flex-shrink-0">
                <div>Categoria</div>
                <div>Descrição</div>
                <div className="text-center">Qtd</div>
                <div className="text-center">Un</div>
                <div className="text-right">R$/Un</div>
                <div className="pr-7 text-right">Total</div>
              </div>

              {/* Items */}
              <div className="flex-1 overflow-y-auto divide-y divide-violet-50 overscroll-contain">
                {form.items.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-16 text-center">
                    <FileText size={32} className="text-violet-200 mb-3" />
                    <p className="text-slate-400 text-sm mb-1">Nenhum item adicionado</p>
                    <p className="text-xs text-slate-400">Use os atalhos à esquerda ou clique em &quot;Adicionar item&quot;</p>
                  </div>
                ) : (
                  form.items.map((item, idx) => (
                    <div key={idx} className="grid grid-cols-2 min-[1100px]:grid-cols-[minmax(7rem,3fr)_minmax(10rem,4fr)_3.25rem_3.25rem_minmax(6.5rem,1.5fr)_minmax(9rem,1.7fr)] gap-3 min-[1100px]:gap-2 px-4 min-[1100px]:px-5 py-4 min-[1100px]:py-2.5 items-end min-[1100px]:items-center hover:bg-violet-50/50 group">
                      <div className="col-span-2 min-[1100px]:col-span-1">
                        <label className="min-[1100px]:hidden block text-xs font-semibold text-slate-500 mb-1">Categoria</label>
                        <div className="relative">
                          <select value={item.category} onChange={e => setItem(idx, "category", e.target.value)}
                            className="w-full min-h-11 appearance-none border border-violet-100 rounded-lg px-3 min-[1100px]:px-2 py-1.5 text-base min-[1100px]:text-xs bg-white focus:outline-none focus:ring-1 focus:ring-violet-400">
                            {CATS.map(c => <option key={c}>{c}</option>)}
                          </select>
                        </div>
                      </div>
                      <div className="col-span-2 min-[1100px]:col-span-1">
                        <label className="min-[1100px]:hidden block text-xs font-semibold text-slate-500 mb-1">Descrição</label>
                        <input value={item.description} onChange={e => setItem(idx, "description", e.target.value)}
                          placeholder="Descrição..."
                          className="w-full min-h-11 border border-violet-100 rounded-lg px-3 min-[1100px]:px-2 py-1.5 text-base min-[1100px]:text-xs focus:outline-none focus:ring-1 focus:ring-violet-400" />
                      </div>
                      <div>
                        <label className="min-[1100px]:hidden block text-xs font-semibold text-slate-500 mb-1">Quantidade</label>
                        <input type="number" value={item.qty} min={0} step={0.5}
                          onChange={e => setItem(idx, "qty", e.target.value)}
                          className="w-full min-h-11 border border-violet-100 rounded-lg px-2 py-1.5 text-base min-[1100px]:text-xs text-left min-[1100px]:text-center tabular-nums focus:outline-none focus:ring-1 focus:ring-violet-400" />
                      </div>
                      <div>
                        <label className="min-[1100px]:hidden block text-xs font-semibold text-slate-500 mb-1">Unidade</label>
                        <select value={item.unit} onChange={e => setItem(idx, "unit", e.target.value)}
                          className="w-full min-h-11 border border-violet-100 rounded-lg px-2 py-1.5 text-base min-[1100px]:text-xs bg-white focus:outline-none focus:ring-1 focus:ring-violet-400">
                          {UNITS.map(u => <option key={u}>{u}</option>)}
                        </select>
                      </div>
                      <div>
                        <label className="min-[1100px]:hidden block text-xs font-semibold text-slate-500 mb-1">Valor unitário</label>
                        <input type="number" value={item.unitPrice} min={0}
                          onChange={e => setItem(idx, "unitPrice", e.target.value)}
                          className="w-full min-h-11 border border-violet-100 rounded-lg px-2 py-1.5 text-base min-[1100px]:text-xs text-left min-[1100px]:text-right tabular-nums focus:outline-none focus:ring-1 focus:ring-violet-400" />
                      </div>
                      <div>
                        <label className="min-[1100px]:hidden block text-xs font-semibold text-slate-500 mb-1">Total</label>
                        <div className="min-h-11 flex min-w-0 items-center justify-end gap-2">
                        <span className="whitespace-nowrap text-sm min-[1100px]:text-xs font-bold tabular-nums text-violet-700">{FMT(item.qty * item.unitPrice)}</span>
                        <button aria-label="Remover item" onClick={() => removeItem(idx)}
                          className="w-11 h-11 min-[1100px]:w-auto min-[1100px]:h-auto shrink-0 flex items-center justify-center min-[1100px]:opacity-0 min-[1100px]:group-hover:opacity-100 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all min-[1100px]:ml-0.5">
                          <Trash2 size={15} />
                        </button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Add item button */}
              <div className="px-4 sm:px-5 py-3 border-t border-violet-100 flex-shrink-0">
                <button onClick={addItem}
                  className="min-h-11 flex items-center gap-2 text-xs font-semibold text-violet-600 hover:text-violet-800">
                  <Plus size={13} /> Adicionar item manualmente
                </button>
              </div>

              {/* Totals bar */}
              {form.items.length > 0 && (
                <div className="border-t-2 border-violet-100 bg-white px-4 sm:px-5 py-4 flex-shrink-0 pb-[max(1rem,env(safe-area-inset-bottom))]">
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 sm:gap-8">
                    <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-500">
                      {totalHours > 0 && <span>Total de horas: <strong className="text-violet-700">{FMT_N(totalHours)}h</strong></span>}
                      {form.area && <span>R$/m²: <strong className="text-violet-700">{FMT(total / form.area)}</strong></span>}
                      {form.estimatedCost > 0 && (
                        <span className={`font-semibold ${margin >= 20 ? "text-green-600" : margin >= 10 ? "text-amber-500" : "text-red-500"}`}>
                          Margem prevista: {margin}% ({FMT(profit)})
                        </span>
                      )}
                    </div>
                    <div className="text-left sm:text-right space-y-1 flex-shrink-0">
                      {(form.discount > 0 || form.indirectCostPct > 0 || form.taxPct > 0 || form.riskReservePct > 0) ? (
                        <>
                          <div className="text-xs text-slate-500">Subtotal: {FMT(sub)}</div>
                          {form.discount > 0 && <div className="text-xs text-green-600">-{form.discount}% desconto</div>}
                          {(form.indirectCostPct + form.taxPct + form.riskReservePct) > 0 && (
                            <div className="text-xs text-slate-500">+{(form.indirectCostPct + form.taxPct + form.riskReservePct).toFixed(1)}% encargos</div>
                          )}
                        </>
                      ) : null}
                      <div className="text-xl font-black text-violet-900">
                        Total: {FMT(total)}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
