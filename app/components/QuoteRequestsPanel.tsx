"use client";
import { useCallback, useEffect, useState } from "react";
import {
  X, Plus, Trash2, Loader2, AlertCircle, ChevronDown, Search,
  Star, Send, CheckCircle2, Package, Trophy, Clock, DollarSign,
  Truck, ThumbsUp, ChevronLeft, FileText
} from "lucide-react";
import { api, type Supplier, type QuoteRequest, type Project } from "../lib/api-client";

const FMT = (v: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(v);

interface RequestItem { name: string; qty: number; unit: string; }
interface SupplierRoundStatus {
  quoteId: string;
  supplierId: string;
  supplierName: string;
  supplierEmail?: string | null;
  status: string;
  viewedAt?: string | null;
  total: number;
  portalUrl?: string | null;
}

// ── Criar solicitação ─────────────────────────────────────────────────────────

function CreateDialog({ project, suppliers, onClose, onCreated }: {
  project: Project; suppliers: Supplier[];
  onClose: () => void; onCreated: (qr: QuoteRequest) => void;
}) {
  const [title, setTitle] = useState("");
  const [deadline, setDeadline] = useState("");
  const [items, setItems] = useState<RequestItem[]>([{ name: "", qty: 1, unit: "un" }]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [catFilter, setCatFilter] = useState("");
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const categories = Array.from(new Set(suppliers.map(s => s.category))).sort();

  const visible = suppliers.filter(s =>
    (!catFilter || s.category === catFilter) &&
    (!search || s.name.toLowerCase().includes(search.toLowerCase()))
  );

  const recommended = [...suppliers]
    .filter(s => !catFilter || s.category === catFilter)
    .sort((a, b) => b.rating - a.rating)
    .slice(0, 3)
    .filter(s => s.rating > 0);

  const toggle = (id: string) =>
    setSelectedIds(p => p.includes(id) ? p.filter(x => x !== id) : [...p, id]);

  const addItem = () => setItems(p => [...p, { name: "", qty: 1, unit: "un" }]);
  const removeItem = (i: number) => setItems(p => p.filter((_, j) => j !== i));
  const setItem = <K extends keyof RequestItem>(i: number, k: K, v: RequestItem[K]) =>
    setItems(p => p.map((it, j) => j === i ? { ...it, [k]: v } : it));

  const submit = async () => {
    const validItems = items.filter(i => i.name.trim() && i.qty > 0);
    if (!title.trim()) return setError("Informe um título.");
    if (validItems.length === 0) return setError("Adicione pelo menos um item.");
    if (selectedIds.length === 0) return setError("Selecione ao menos um fornecedor.");

    setSaving(true); setError("");
    try {
      const qr = await api.quoteRequests.create(project.id, {
        title: title.trim(),
        deadline: deadline || undefined,
        items: validItems,
        supplierIds: selectedIds,
      });
      onCreated(qr);
    } catch (e: unknown) { setError(e instanceof Error ? e.message : "Não foi possível criar a solicitação."); }
    finally { setSaving(false); }
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white rounded-t-3xl sm:rounded-2xl w-full max-w-2xl h-[94dvh] sm:h-auto sm:max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-b border-violet-100 flex-shrink-0">
          <div>
            <h2 className="font-bold text-violet-900">Solicitar Cotação</h2>
            <p className="text-xs text-slate-400">{project.name}</p>
          </div>
          <button aria-label="Fechar" onClick={onClose} className="w-11 h-11 -mr-2 flex items-center justify-center rounded-xl hover:bg-violet-50"><X size={18} className="text-slate-400" /></button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 overscroll-contain">
          {error && (
            <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-600 text-sm px-3 py-2.5 rounded-xl">
              <AlertCircle size={14} />{error}
            </div>
          )}

          {/* Título + prazo */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-500 mb-1.5">Título *</label>
              <input value={title} onChange={e => setTitle(e.target.value)}
                placeholder="Ex: Marcenaria — Cozinha e Closets"
                className="w-full min-h-12 border border-violet-200 rounded-xl px-3 py-2.5 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-violet-400" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1.5">Prazo limite</label>
              <input type="date" value={deadline} onChange={e => setDeadline(e.target.value)}
                className="w-full min-h-12 border border-violet-200 rounded-xl px-3 py-2.5 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-violet-400" />
            </div>
          </div>

          {/* Itens */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold text-slate-500">Itens desejados *</label>
              <button onClick={addItem} className="flex items-center gap-1 text-xs font-semibold text-violet-600 hover:text-violet-800">
                <Plus size={12} /> item
              </button>
            </div>
            <div className="space-y-2">
              {items.map((item, i) => (
                <div key={i} className="grid grid-cols-12 gap-2">
                  <input value={item.name} onChange={e => setItem(i, "name", e.target.value)}
                    placeholder="Descrição do item" className="col-span-12 sm:col-span-7 min-h-11 border border-violet-200 rounded-xl px-3 py-2 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-violet-400" />
                  <input type="number" min={0.01} step={0.5} value={item.qty}
                    onChange={e => setItem(i, "qty", Number(e.target.value))}
                    className="col-span-5 sm:col-span-2 w-full min-h-11 border border-violet-200 rounded-xl px-2 py-2 text-base sm:text-sm text-center focus:outline-none focus:ring-2 focus:ring-violet-400" />
                  <select value={item.unit} onChange={e => setItem(i, "unit", e.target.value)}
                    className="col-span-5 sm:col-span-2 w-full min-h-11 border border-violet-200 rounded-xl px-2 py-2 text-base sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-violet-400">
                    {["un","m²","m","vb","conj","h"].map(u => <option key={u}>{u}</option>)}
                  </select>
                  <button onClick={() => removeItem(i)} disabled={items.length === 1}
                    aria-label="Remover item" className="col-span-2 sm:col-span-1 min-h-11 flex items-center justify-center rounded-xl text-slate-400 hover:text-red-500 hover:bg-red-50 disabled:opacity-30">
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Fornecedores */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold text-slate-500">
                Fornecedores *
                <span className="text-violet-500 ml-1">({selectedIds.length} selecionado{selectedIds.length !== 1 ? "s" : ""})</span>
              </label>
            </div>

            <div className="flex flex-col sm:flex-row gap-2 mb-3">
              <div className="relative flex-1">
                <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar..."
                  className="w-full min-h-11 pl-8 pr-3 py-2 border border-violet-100 rounded-xl text-base sm:text-xs focus:outline-none focus:ring-2 focus:ring-violet-300" />
              </div>
              <div className="relative">
                <select value={catFilter} onChange={e => setCatFilter(e.target.value)}
                  className="w-full sm:w-auto min-h-11 appearance-none border border-violet-100 rounded-xl px-3 py-2 text-base sm:text-xs bg-white focus:outline-none focus:ring-2 focus:ring-violet-300 pr-7">
                  <option value="">Todas</option>
                  {categories.map(c => <option key={c}>{c}</option>)}
                </select>
                <ChevronDown size={11} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              </div>
            </div>

            {recommended.length > 0 && (
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 mb-3">
                <p className="text-xs font-semibold text-amber-700 flex items-center gap-1.5 mb-2">
                  <Trophy size={12} /> Recomendados (melhor avaliados)
                </p>
                <div className="flex flex-wrap gap-2">
                  {recommended.map(s => (
                    <button key={s.id} onClick={() => toggle(s.id)}
                      className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-all ${selectedIds.includes(s.id) ? "bg-violet-600 text-white border-violet-600" : "bg-white text-slate-600 border-amber-200 hover:border-violet-400"}`}>
                      {selectedIds.includes(s.id) && <CheckCircle2 size={11} />}
                      {s.name}
                      <span className="flex items-center gap-0.5">
                        <Star size={9} className="fill-amber-400 text-amber-400" />{s.rating}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-1 max-h-48 overflow-y-auto border border-violet-100 rounded-xl p-2">
              {visible.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-3">Nenhum fornecedor encontrado</p>
              ) : visible.map(s => (
                <label key={s.id} className="flex items-center gap-3 p-2 rounded-lg hover:bg-violet-50 cursor-pointer">
                  <input type="checkbox" checked={selectedIds.includes(s.id)} onChange={() => toggle(s.id)}
                    className="w-4 h-4 accent-violet-600" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-700">{s.name}</p>
                    <p className="text-xs text-slate-400">{s.category}</p>
                  </div>
                  {s.rating > 0 && (
                    <span className="flex items-center gap-1 text-xs text-slate-500">
                      <Star size={11} className="fill-amber-400 text-amber-400" />{s.rating}
                    </span>
                  )}
                </label>
              ))}
            </div>
          </div>
        </div>

        <div className="flex gap-3 px-4 sm:px-6 pb-[max(1rem,env(safe-area-inset-bottom))] sm:pb-6 flex-shrink-0">
          <button onClick={onClose} className="flex-1 min-h-12 py-2.5 border border-violet-200 rounded-xl text-sm font-semibold text-slate-500">Cancelar</button>
          <button onClick={submit} disabled={saving}
            className="flex-1 min-h-12 flex items-center justify-center gap-2 py-2.5 bg-violet-600 text-white rounded-xl text-sm font-semibold hover:bg-violet-700 disabled:bg-violet-400">
            {saving ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
            Enviar para {selectedIds.length} fornecedor{selectedIds.length !== 1 ? "es" : ""}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Preencher resposta de um fornecedor ───────────────────────────────────────

function AnswerDialog({ projectId, requestId, quoteId, supplierName, existingItems, onClose, onSaved }: {
  projectId: string; requestId: string; quoteId: string; supplierName: string;
  existingItems: { id: string; name: string; qty: number; unit: string; unitPrice: number }[];
  onClose: () => void; onSaved: (qr: QuoteRequest) => void;
}) {
  const [items, setItems] = useState(existingItems.map(i => ({ ...i })));
  const [deliveryDate, setDeliveryDate] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const total = items.reduce((s, i) => s + i.qty * i.unitPrice, 0);

  const submit = async () => {
    setSaving(true); setError("");
    try {
      await api.quoteRequests.answer(projectId, requestId, {
        quoteId,
        items: items.map(i => ({ id: i.id, name: i.name, qty: i.qty, unit: i.unit, unitPrice: i.unitPrice })),
        promisedDeliveryDate: deliveryDate || undefined,
        notes: notes || undefined,
      });
      const updated = await api.quoteRequests.get(projectId, requestId);
      onSaved(updated);
    } catch (e: unknown) { setError(e instanceof Error ? e.message : "Não foi possível salvar a resposta."); }
    finally { setSaving(false); }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white rounded-t-3xl sm:rounded-2xl w-full max-w-lg h-[94dvh] sm:h-auto sm:max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-b border-violet-100 flex-shrink-0">
          <div>
            <h2 className="font-bold text-violet-900">Preencher Resposta</h2>
            <p className="text-xs text-slate-400">{supplierName}</p>
          </div>
          <button aria-label="Fechar" onClick={onClose} className="w-11 h-11 -mr-2 flex items-center justify-center rounded-xl hover:bg-violet-50"><X size={18} className="text-slate-400" /></button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 overscroll-contain">
          {error && <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-600 text-sm px-3 py-2.5 rounded-xl"><AlertCircle size={14} />{error}</div>}

          <div>
            <div className="hidden sm:grid grid-cols-12 gap-2 mb-2 px-1">
              <p className="col-span-5 text-xs font-semibold text-slate-400">Item</p>
              <p className="col-span-2 text-xs font-semibold text-slate-400 text-center">Qtd</p>
              <p className="col-span-1 text-xs font-semibold text-slate-400 text-center">Un</p>
              <p className="col-span-4 text-xs font-semibold text-slate-400 text-right">R$/Un</p>
            </div>
            <div className="space-y-2">
              {items.map((item, i) => (
                <div key={item.id} className="grid grid-cols-2 sm:grid-cols-12 gap-2 items-end border border-violet-100 sm:border-0 rounded-xl sm:rounded-none p-3 sm:p-0">
                  <div className="col-span-2 sm:col-span-5 text-sm text-slate-700 font-medium">{item.name}</div>
                  <div className="sm:col-span-2">
                    <label className="sm:hidden block text-xs text-slate-400 mb-1">Quantidade</label>
                    <input type="number" min={0.01} step={0.5} value={item.qty}
                      onChange={e => setItems(p => p.map((it, j) => j === i ? { ...it, qty: Number(e.target.value) } : it))}
                      className="w-full min-h-11 border border-violet-200 rounded-lg px-2 py-1.5 text-base sm:text-xs text-center focus:outline-none focus:ring-1 focus:ring-violet-400" />
                  </div>
                  <div className="sm:col-span-1 min-h-11 flex items-center text-xs text-slate-400 sm:justify-center"><span className="sm:hidden mr-1">Unidade:</span>{item.unit}</div>
                  <div className="col-span-2 sm:col-span-4">
                    <label className="sm:hidden block text-xs text-slate-400 mb-1">Valor unitário</label>
                    <div className="relative">
                      <span className="absolute left-2 top-1/2 -translate-y-1/2 text-xs text-slate-400">R$</span>
                      <input type="number" min={0} step={0.01} value={item.unitPrice || ""}
                        placeholder="0,00"
                        onChange={e => setItems(p => p.map((it, j) => j === i ? { ...it, unitPrice: Number(e.target.value) } : it))}
                        className="w-full min-h-11 border border-violet-200 rounded-lg pl-7 pr-2 py-1.5 text-base sm:text-xs text-right focus:outline-none focus:ring-1 focus:ring-violet-400" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 bg-violet-50 rounded-xl p-3">
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1.5">Prazo prometido de entrega</label>
              <input type="date" value={deliveryDate} onChange={e => setDeliveryDate(e.target.value)}
                className="w-full min-h-11 border border-violet-200 rounded-xl px-3 py-2 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-violet-400 bg-white" />
            </div>
            <div className="text-left sm:text-right">
              <p className="text-xs text-slate-400 mb-0.5">Total da proposta</p>
              <p className="text-2xl font-black text-violet-700">{FMT(total)}</p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1.5">Observações do fornecedor</label>
            <textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2}
              placeholder="Condições, prazo de pagamento, garantia..."
              className="w-full border border-violet-200 rounded-xl px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-violet-400" />
          </div>
        </div>

        <div className="flex gap-3 px-4 sm:px-6 pb-[max(1rem,env(safe-area-inset-bottom))] sm:pb-6 flex-shrink-0">
          <button onClick={onClose} className="flex-1 min-h-12 py-2.5 border border-violet-200 rounded-xl text-sm font-semibold text-slate-500">Cancelar</button>
          <button onClick={submit} disabled={saving}
            className="flex-1 min-h-12 flex items-center justify-center gap-2 py-2.5 bg-violet-600 text-white rounded-xl text-sm font-semibold hover:bg-violet-700 disabled:bg-violet-400">
            {saving ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
            Salvar resposta
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Comparação lado a lado ─────────────────────────────────────────────────────

function ComparisonDialog({ projectId, requestId, onClose, onUpdated }: {
  projectId: string; requestId: string; onClose: () => void; onUpdated?: () => void;
}) {
  const [data, setData] = useState<QuoteRequest | null>(null);
  const [loading, setLoading] = useState(true);
  const [answering, setAnswering] = useState<{ quoteId: string; supplierName: string } | null>(null);
  const [approving, setApproving] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [sendResults, setSendResults] = useState<{ supplierName: string; sent: boolean; reason?: string; email?: string | null; portalUrl?: string | null }[] | null>(null);
  const [supplierStatuses, setSupplierStatuses] = useState<SupplierRoundStatus[]>([]);
  const [activeTab, setActiveTab] = useState<"comparacao" | "envio">("envio");

  const load = useCallback(() => {
    setLoading(true);
    Promise.all([
      api.quoteRequests.get(projectId, requestId),
      fetch(`/api/projects/${projectId}/quote-requests/${requestId}/send`).then(r => r.ok ? r.json() : { statuses: [] }),
    ]).then(([qr, statusData]) => {
      setData(qr);
      setSupplierStatuses((statusData as { statuses?: SupplierRoundStatus[] }).statuses ?? []);
      // Se já tem respostas, ir direto para a comparação
      if (qr.quotes.some(q => q.total > 0)) setActiveTab("comparacao");
    }).finally(() => setLoading(false));
  }, [projectId, requestId]);

  useEffect(() => {
    const frame = requestAnimationFrame(load);
    return () => cancelAnimationFrame(frame);
  }, [load]);

  const approve = async (quoteId: string) => {
    if (!confirm("Aprovar esta proposta vai rejeitar as demais automaticamente. Confirma?")) return;
    setApproving(quoteId); setError("");
    try {
      const updated = await api.quoteRequests.approve(projectId, requestId, quoteId);
      setData(updated); onUpdated?.();
    } catch (e: unknown) { setError(e instanceof Error ? e.message : "Não foi possível aprovar a proposta."); }
    finally { setApproving(null); }
  };

  const sendEmails = async (supplierIds?: string[]) => {
    setSending(true); setSendResults(null); setError("");
    try {
      const res = await fetch(`/api/projects/${projectId}/quote-requests/${requestId}/send`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(supplierIds ? { supplierIds } : {}),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error ?? "Erro ao enviar");
      setSendResults(result.results);
      // Atualiza status dos fornecedores
      const statusRes = await fetch(`/api/projects/${projectId}/quote-requests/${requestId}/send`);
      if (statusRes.ok) setSupplierStatuses((await statusRes.json()).statuses ?? []);
    } catch (e: unknown) { setError(e instanceof Error ? e.message : "Não foi possível enviar as solicitações."); }
    finally { setSending(false); }
  };

  const copyLink = (url: string) => {
    navigator.clipboard.writeText(url);
  };

  const comp = data?.comparison;

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white rounded-t-3xl sm:rounded-2xl w-full max-w-4xl h-[95dvh] sm:h-auto sm:max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-3 sm:px-6 py-3 sm:py-4 border-b border-violet-100 flex-shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <button aria-label="Fechar comparação" onClick={onClose} className="w-11 h-11 flex-shrink-0 flex items-center justify-center text-slate-400 hover:text-slate-600 rounded-xl hover:bg-slate-100">
              <ChevronLeft size={18} />
            </button>
            <div className="min-w-0">
              <h2 className="font-bold text-violet-900">{data?.title ?? "Cotação"}</h2>
              {comp && (
                <p className="text-xs text-slate-400">
                  {comp.answeredCount} de {comp.totalSuppliers} fornecedores responderam
                </p>
              )}
            </div>
          </div>
          <div className="hidden sm:flex items-center gap-2">
            {data?.status === "CLOSED" && (
              <span className="text-xs font-semibold px-3 py-1.5 rounded-full bg-green-100 text-green-700">Encerrada</span>
            )}
            {data?.deadline && (
              <span className="text-xs text-slate-400">Prazo: {new Date(data.deadline).toLocaleDateString("pt-BR")}</span>
            )}
          </div>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1 px-3 sm:px-6 pt-3 sm:pt-4 flex-shrink-0 overflow-x-auto scrollbar-hide">
          <button onClick={() => setActiveTab("envio")}
            className={`min-h-11 px-4 py-2 rounded-xl whitespace-nowrap text-sm font-semibold transition-all flex items-center gap-1.5 ${activeTab === "envio" ? "bg-violet-600 text-white" : "text-slate-500 hover:bg-violet-50"}`}>
            <Send size={13} /> Enviar para fornecedores
          </button>
          <button onClick={() => setActiveTab("comparacao")}
            className={`min-h-11 px-4 py-2 rounded-xl whitespace-nowrap text-sm font-semibold transition-all flex items-center gap-1.5 ${activeTab === "comparacao" ? "bg-violet-600 text-white" : "text-slate-500 hover:bg-violet-50"}`}>
            <Trophy size={13} /> Comparar respostas
            {comp && comp.answeredCount > 0 && (
              <span className="bg-violet-100 text-violet-600 text-xs px-1.5 py-0.5 rounded-full">{comp.answeredCount}</span>
            )}
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 overscroll-contain">
          {loading ? (
            <div className="flex items-center justify-center py-20"><Loader2 size={24} className="animate-spin text-violet-400" /></div>
          ) : !data ? (
            <p className="text-center text-slate-400 py-10">Solicitação não encontrada</p>
          ) : (

            /* ── ABA: ENVIAR ───────────────────────────────────────────────── */
            activeTab === "envio" ? (
              <div className="space-y-4">
                {error && <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-600 text-sm px-3 py-2.5 rounded-xl"><AlertCircle size={14} />{error}</div>}

                {/* Itens resumo */}
                <div className="bg-violet-50 border border-violet-100 rounded-xl p-4">
                  <p className="text-xs font-semibold text-slate-500 mb-2">Itens desta solicitação</p>
                  <div className="flex flex-wrap gap-2">
                    {data.items.map(item => (
                      <span key={item.id} className="text-xs bg-white border border-violet-200 px-2.5 py-1 rounded-lg text-slate-600">
                        {item.name} — {item.qty} {item.unit}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Resultado do envio */}
                {sendResults && (
                  <div className="bg-green-50 border border-green-200 rounded-xl p-4 space-y-2">
                    <p className="text-sm font-semibold text-green-800 flex items-center gap-2">
                      <CheckCircle2 size={15} /> Resultado do envio
                    </p>
                    {sendResults.map((r, i) => (
                      <div key={i} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 text-sm">
                        <span className="text-slate-700">{r.supplierName}</span>
                        {r.sent
                          ? <span className="text-green-600 font-medium flex items-center gap-1"><CheckCircle2 size={12} /> Email enviado para {r.email}</span>
                          : <span className="text-amber-600 text-xs">{r.reason}</span>
                        }
                      </div>
                    ))}
                  </div>
                )}

                {/* Status por fornecedor */}
                <div className="space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <p className="text-sm font-bold text-violet-900">Fornecedores nesta rodada</p>
                    {data.status === "OPEN" && (
                      <button onClick={() => sendEmails()} disabled={sending}
                        className="min-h-11 flex items-center justify-center gap-1.5 text-xs font-semibold text-white bg-violet-600 px-3 py-2 rounded-xl hover:bg-violet-700 disabled:opacity-50">
                        {sending ? <Loader2 size={12} className="animate-spin" /> : <Send size={12} />}
                        {sending ? "Enviando..." : "Enviar para todos que aguardam"}
                      </button>
                    )}
                  </div>

                  {supplierStatuses.map(s => {
                    const statusBadge =
                      s.status === "APROVADA" ? { label: "Aprovada", color: "bg-green-100 text-green-700" } :
                      s.status === "REJEITADA" ? { label: "Rejeitada", color: "bg-slate-100 text-slate-500" } :
                      s.status === "RECEBIDA" ? { label: "Respondeu", color: "bg-blue-100 text-blue-700" } :
                      { label: "Aguardando", color: "bg-amber-100 text-amber-700" };

                    return (
                      <div key={s.quoteId} className="bg-white border border-violet-100 rounded-xl p-4">
                        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <p className="font-semibold text-slate-800">{s.supplierName}</p>
                              <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${statusBadge.color}`}>
                                {statusBadge.label}
                              </span>
                            </div>

                            {s.supplierEmail ? (
                              <p className="text-xs text-slate-400">✉️ {s.supplierEmail}</p>
                            ) : (
                              <p className="text-xs text-red-400">⚠️ Sem email cadastrado — use o link abaixo</p>
                            )}

                            {s.viewedAt && (
                              <p className="text-xs text-violet-500 mt-0.5">
                                👁 Visualizou em {new Date(s.viewedAt).toLocaleString("pt-BR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}
                              </p>
                            )}

                            {s.total > 0 && (
                              <p className="text-xs text-green-700 font-semibold mt-0.5">
                                💰 Proposta: {FMT(s.total)}
                              </p>
                            )}
                          </div>

                          {/* Ações por fornecedor */}
                          {data.status === "OPEN" && s.status === "AGUARDANDO" && (
                            <div className="flex items-center gap-2 flex-shrink-0 flex-wrap">
                              {s.supplierEmail && (
                                <button onClick={() => sendEmails([s.supplierId])} disabled={sending}
                                  className="flex items-center gap-1 text-xs font-semibold text-violet-600 border border-violet-200 px-2.5 py-1.5 rounded-xl hover:bg-violet-50 disabled:opacity-50 whitespace-nowrap">
                                  <Send size={11} /> Reenviar email
                                </button>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Link copiável — sempre visível */}
                        {s.portalUrl && (
                          <div className="mt-3 pt-3 border-t border-violet-50 flex items-center gap-2">
                            <div className="flex-1 bg-violet-50 border border-violet-100 rounded-lg px-3 py-1.5 overflow-hidden">
                              <p className="text-xs text-violet-700 truncate font-mono">{s.portalUrl}</p>
                            </div>
                            <button onClick={() => copyLink(s.portalUrl ?? "")}
                              className="flex items-center gap-1 text-xs font-semibold text-slate-500 border border-slate-200 px-2.5 py-1.5 rounded-lg hover:bg-slate-50 whitespace-nowrap">
                              Copiar link
                            </button>
                            <a href={s.portalUrl} target="_blank" rel="noreferrer"
                              className="flex items-center gap-1 text-xs font-semibold text-violet-600 border border-violet-200 px-2.5 py-1.5 rounded-lg hover:bg-violet-50 whitespace-nowrap">
                              Abrir
                            </a>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

            /* ── ABA: COMPARAR ──────────────────────────────────────────────── */
            ) : (
              <div className="space-y-4">
                {error && <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-600 text-sm px-3 py-2.5 rounded-xl"><AlertCircle size={14} />{error}</div>}

                {comp && comp.answeredCount === 0 && (
                  <div className="text-center py-10 bg-violet-50 rounded-xl border border-violet-100">
                    <Package size={32} className="text-violet-200 mx-auto mb-3" />
                    <p className="text-slate-500 text-sm font-medium">Nenhum fornecedor respondeu ainda</p>
                    <p className="text-xs text-slate-400 mt-1">Envie os links na aba &quot;Enviar para fornecedores&quot;</p>
                    <button onClick={() => setActiveTab("envio")} className="mt-3 text-xs font-semibold text-violet-600 hover:text-violet-800">
                      → Ir para envio
                    </button>
                  </div>
                )}

                {comp && comp.answeredCount > 0 && (
                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 bg-violet-50 border border-violet-100 rounded-xl px-4 py-2.5">
                    <span className="flex items-center gap-1.5"><DollarSign size={12} className="text-green-600" />Melhor preço</span>
                    <span className="flex items-center gap-1.5"><Clock size={12} className="text-blue-600" />Mais rápido</span>
                    <span className="flex items-center gap-1.5"><Trophy size={12} className="text-amber-500" />Melhor custo-benefício (50% preço + 30% prazo + 20% rating)</span>
                  </div>
                )}

                <div className="bg-slate-50 border border-slate-100 rounded-xl p-4">
                  <p className="text-xs font-semibold text-slate-500 mb-2.5">Itens solicitados</p>
                  <div className="flex flex-wrap gap-2">
                    {data.items.map(item => (
                      <span key={item.id} className="text-xs bg-white border border-slate-200 px-2.5 py-1 rounded-lg text-slate-600">
                        {item.name} — {item.qty} {item.unit}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="space-y-3">
                  {data.quotes.map(quote => {
                    const isBestPrice = comp?.bestPriceId === quote.id;
                    const isBestDeadline = comp?.bestDeadlineId === quote.id;
                    const isBestValue = comp?.bestValueId === quote.id;
                    const hasAnswered = quote.total > 0;
                    const isApproved = quote.status === "APROVADA";
                    const isRejected = quote.status === "REJEITADA";

                    return (
                      <div key={quote.id}
                        className={`rounded-2xl border-2 p-5 transition-all ${isApproved ? "border-green-300 bg-green-50" : isRejected ? "border-slate-200 bg-slate-50 opacity-60" : isBestValue ? "border-amber-300 bg-amber-50" : "border-violet-100 bg-white"}`}>
                        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 mb-3">
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className="font-bold text-slate-800">{quote.supplier?.name}</p>
                              {(quote.supplier?.rating ?? 0) > 0 && (
                                <span className="flex items-center gap-0.5 text-xs text-amber-600 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                                  <Star size={10} className="fill-amber-400 text-amber-400" />{quote.supplier?.rating}
                                </span>
                              )}
                              {isApproved && <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-green-100 text-green-700">✓ Aprovada</span>}
                              {isRejected && <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-200 text-slate-500">Rejeitada</span>}
                              {isBestValue && !isApproved && !isRejected && (
                                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 flex items-center gap-1">
                                  <Trophy size={10} />Melhor custo-benefício
                                </span>
                              )}
                            </div>

                            {hasAnswered ? (
                              <div className="flex items-center gap-4 mt-1.5 flex-wrap">
                                <span className={`text-2xl font-black ${isBestPrice ? "text-green-600" : "text-slate-800"}`}>
                                  {FMT(quote.total)}
                                  {isBestPrice && <span className="text-sm ml-1 font-semibold text-green-500">↓ menor preço</span>}
                                </span>
                                {quote.promisedDeliveryDate && (
                                  <span className={`text-xs flex items-center gap-1 ${isBestDeadline ? "text-blue-600 font-semibold" : "text-slate-400"}`}>
                                    <Truck size={11} />{new Date(quote.promisedDeliveryDate).toLocaleDateString("pt-BR")}
                                    {isBestDeadline && <span className="text-blue-500">↑ mais rápido</span>}
                                  </span>
                                )}
                              </div>
                            ) : (
                              <p className="text-sm text-slate-400 mt-1 italic">Aguardando resposta...</p>
                            )}
                          </div>

                          {!isApproved && !isRejected && (
                            <div className="flex items-center gap-2 flex-shrink-0">
                              {data.status === "OPEN" && (
                                <button onClick={() => setAnswering({ quoteId: quote.id, supplierName: quote.supplier?.name ?? "" })}
                                  className="text-xs font-semibold text-violet-600 border border-violet-200 px-3 py-1.5 rounded-xl hover:bg-violet-50 whitespace-nowrap">
                                  {hasAnswered ? "Editar resposta" : "Preencher"}
                                </button>
                              )}
                              {data.status === "OPEN" && hasAnswered && (
                                <button onClick={() => approve(quote.id)} disabled={!!approving}
                                  className="flex items-center gap-1.5 text-xs font-semibold text-white bg-green-600 px-3 py-1.5 rounded-xl hover:bg-green-700 disabled:opacity-50 whitespace-nowrap">
                                  {approving === quote.id ? <Loader2 size={12} className="animate-spin" /> : <ThumbsUp size={12} />}
                                  Aprovar
                                </button>
                              )}
                            </div>
                          )}
                        </div>

                        {hasAnswered && (quote.items ?? []).length > 0 && (
                          <div className="mt-3 pt-3 border-t border-violet-100/50 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                            {quote.items!.map(item => (
                              <div key={item.id} className="flex justify-between text-xs">
                                <span className="text-slate-500">{item.name}</span>
                                <span className="font-semibold text-slate-700">{FMT(item.unitPrice)}/{item.unit}</span>
                              </div>
                            ))}
                          </div>
                        )}

                        {quote.notes && (
                          <p className="text-xs text-slate-400 mt-2 italic border-t border-violet-100/50 pt-2">&quot;{quote.notes}&quot;</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )
          )}
        </div>
      </div>

      {answering && data && (
        <AnswerDialog
          projectId={projectId} requestId={requestId}
          quoteId={answering.quoteId} supplierName={answering.supplierName}
          existingItems={(data.quotes.find(q => q.id === answering.quoteId)?.items ?? []).map(i => ({
            id: i.id, name: i.name, qty: i.qty, unit: i.unit, unitPrice: i.unitPrice ?? 0,
          }))}
          onClose={() => setAnswering(null)}
          onSaved={updated => { setData(updated); setAnswering(null); onUpdated?.(); }}
        />
      )}
    </div>
  );
}

// ── Painel principal ───────────────────────────────────────────────────────────

export default function QuoteRequestsPanel({ project, suppliers, onChanged }: {
  project: Project; suppliers: Supplier[]; onChanged?: () => void;
}) {
  const [requests, setRequests] = useState<QuoteRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [openComparison, setOpenComparison] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    api.quoteRequests.list(project.id).then(setRequests).finally(() => setLoading(false));
  }, [project.id]);

  useEffect(() => {
    const frame = requestAnimationFrame(load);
    return () => cancelAnimationFrame(frame);
  }, [load]);

  return (
    <div>
      {showCreate && (
        <CreateDialog project={project} suppliers={suppliers}
          onClose={() => setShowCreate(false)}
          onCreated={qr => { setRequests(p => [qr, ...p]); setShowCreate(false); setOpenComparison(qr.id); }} />
      )}
      {openComparison && (
        <ComparisonDialog projectId={project.id} requestId={openComparison}
          onClose={() => { setOpenComparison(null); load(); onChanged?.(); }}
          onUpdated={() => { load(); onChanged?.(); }} />
      )}

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
        <h3 className="font-bold text-violet-900 text-sm flex items-center gap-2">
          <FileText size={15} className="text-violet-500" /> Solicitações de Cotação
          {requests.length > 0 && (
            <span className="text-xs bg-violet-100 text-violet-600 px-2 py-0.5 rounded-full">{requests.length}</span>
          )}
        </h3>
        <button onClick={() => setShowCreate(true)}
          className="min-h-11 flex items-center justify-center gap-1.5 text-xs font-semibold text-white bg-violet-600 px-3 py-2 rounded-xl hover:bg-violet-700">
          <Plus size={13} /> Solicitar cotação
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-8"><Loader2 size={20} className="animate-spin text-violet-400" /></div>
      ) : requests.length === 0 ? (
        <div className="text-center py-8 bg-violet-50 rounded-xl border border-violet-100">
          <Package size={24} className="text-violet-200 mx-auto mb-2" />
          <p className="text-xs text-slate-400">Nenhuma solicitação neste projeto</p>
          <button onClick={() => setShowCreate(true)}
            className="mt-3 text-xs font-semibold text-violet-600 hover:text-violet-800">
            + Criar primeira solicitação
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          {requests.map(req => {
            const answered = req.quotes.filter(q => q.total > 0).length;
            const approved = req.quotes.find(q => q.status === "APROVADA");
            return (
              <button key={req.id} onClick={() => setOpenComparison(req.id)}
                className="w-full flex items-center gap-4 p-3.5 bg-white border border-violet-100 rounded-xl hover:border-violet-300 hover:shadow-sm transition-all text-left">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-slate-700 truncate">{req.title}</p>
                  <p className="text-xs text-slate-400">
                    {answered}/{req.quotes.length} respostas
                    {approved && <span className="text-green-600 font-medium ml-1.5">· {approved.supplier?.name} aprovado ({FMT(approved.total)})</span>}
                    {!approved && answered > 0 && (
                      <span className="text-violet-500 ml-1.5">· {answered} proposta{answered > 1 ? "s" : ""} aguardando comparação</span>
                    )}
                  </p>
                </div>
                <span className={`text-xs font-semibold px-2.5 py-1 rounded-full flex-shrink-0 ${req.status === "OPEN" ? "bg-blue-100 text-blue-600" : "bg-green-100 text-green-700"}`}>
                  {req.status === "OPEN" ? "Em aberto" : "Encerrada"}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
