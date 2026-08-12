"use client";
import { useEffect, useState } from "react";
import { api, type Quote, type Supplier, type Project } from "../lib/api-client";
import { Plus, Star, Phone, Mail, Search, X, AlertCircle, Loader2, ChevronDown, Package, CheckCircle2, Trophy, Clock, TrendingUp, Truck } from "lucide-react";
import QuoteRequestsPanel from "./QuoteRequestsPanel";

const quoteStatusMap: Record<string, { label: string; color: string }> = {
  AGUARDANDO: { label: "Aguardando",  color: "bg-slate-100 text-slate-500 border-slate-200" },
  RECEBIDA:   { label: "Recebida",    color: "bg-blue-100 text-blue-600 border-blue-200" },
  APROVADA:   { label: "Aprovada",    color: "bg-green-100 text-green-600 border-green-200" },
  REJEITADA:  { label: "Rejeitada",   color: "bg-red-100 text-red-500 border-red-200" },
};

const pct = (v: number | null) => v === null ? "—" : `${Math.round(v * 100)}%`;

function DeliveryModal({ quote, projectId, onClose, onSaved }: {
  quote: Quote; projectId: string; onClose: () => void; onSaved: (q: Quote) => void;
}) {
  const [date, setDate] = useState(new Date().toISOString().slice(0,10));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setSaving(true); setError("");
    try {
      const updated = await api.quotes.markDelivered(projectId, quote.id, date);
      onSaved(updated);
    } catch (err: unknown) { setError(err instanceof Error ? err.message : "Não foi possível confirmar a entrega."); }
    finally { setSaving(false); }
  };

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white rounded-t-3xl sm:rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-b border-violet-100">
          <h2 className="font-bold text-violet-900">Confirmar Entrega</h2>
          <button type="button" aria-label="Fechar" onClick={onClose} className="w-11 h-11 -mr-2 flex items-center justify-center rounded-xl hover:bg-violet-50"><X size={18} className="text-slate-400"/></button>
        </div>
        <form onSubmit={submit} className="p-4 sm:p-6 space-y-4">
          {error && <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-600 text-sm px-3 py-2.5 rounded-xl"><AlertCircle size={14}/>{error}</div>}
          {quote.promisedDeliveryDate && (
            <p className="text-xs text-slate-400">
              Prazo prometido: <strong className="text-slate-600">{new Date(quote.promisedDeliveryDate).toLocaleDateString("pt-BR")}</strong>
            </p>
          )}
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1.5">Data real de entrega *</label>
            <input type="date" value={date} onChange={e=>setDate(e.target.value)} required
              className="w-full min-h-12 border border-violet-200 rounded-xl px-3 py-2.5 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"/>
          </div>
          <p className="text-xs text-slate-400">
            Essa informação alimenta automaticamente o cálculo de pontualidade e o rating do fornecedor.
          </p>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="flex-1 min-h-12 py-2.5 border border-violet-200 rounded-xl text-sm font-semibold text-slate-500">Cancelar</button>
            <button type="submit" disabled={saving} className="flex-1 min-h-12 py-2.5 bg-violet-600 text-white rounded-xl text-sm font-semibold hover:bg-violet-700 disabled:bg-violet-400 flex items-center justify-center gap-2">
              {saving ? <Loader2 size={14} className="animate-spin"/> : <Truck size={14}/>}Confirmar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function NewSupplierModal({ onClose, onCreated }: { onClose: () => void; onCreated: (s: Supplier) => void }) {
  const [form, setForm] = useState({ name:"", category:"Mobiliário", contact:"", email:"", phone:"", notes:"" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const set = (k: keyof typeof form, v: string) => setForm(p => ({ ...p, [k]: v }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); setError(""); setLoading(true);
    try { onCreated(await api.suppliers.create(form)); }
    catch (err: unknown) { setError(err instanceof Error ? err.message : "Não foi possível criar o fornecedor."); }
    finally { setLoading(false); }
  };

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white rounded-t-3xl sm:rounded-2xl w-full max-w-md shadow-2xl max-h-[92dvh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-b border-violet-100 flex-shrink-0">
          <h2 className="font-bold text-violet-900">Novo Fornecedor</h2>
          <button type="button" aria-label="Fechar" onClick={onClose} className="w-11 h-11 -mr-2 flex items-center justify-center rounded-xl hover:bg-violet-50"><X size={18} className="text-slate-400"/></button>
        </div>
        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4 overflow-y-auto">
          {error && <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-600 text-sm px-3 py-2.5 rounded-xl"><AlertCircle size={14}/>{error}</div>}
          {[
            { key:"name", label:"Nome *", placeholder:"Ex: Móveis Bertolucci", required:true },
            { key:"contact", label:"Contato", placeholder:"Nome do responsável" },
            { key:"email", label:"Email", placeholder:"fornecedor@email.com" },
            { key:"phone", label:"Telefone", placeholder:"(11) 99999-9999" },
          ].map(f => (
            <div key={f.key}>
              <label className="block text-xs font-semibold text-slate-500 mb-1.5">{f.label}</label>
              <input value={form[f.key as keyof typeof form]} onChange={e=>set(f.key as keyof typeof form,e.target.value)} required={f.required} placeholder={f.placeholder}
                className="w-full min-h-12 border border-violet-200 rounded-xl px-3 py-2.5 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"/>
            </div>
          ))}
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1.5">Categoria *</label>
            <div className="relative">
              <select value={form.category} onChange={e=>set("category",e.target.value)}
                className="w-full min-h-12 appearance-none border border-violet-200 rounded-xl px-3 py-2.5 text-base sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-violet-400">
                {["Mobiliário","Iluminação","Revestimento","Piso","Marcenaria","Vidraçaria","Metais","Têxtil","Outros"].map(c=><option key={c}>{c}</option>)}
              </select>
              <ChevronDown size={13} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"/>
            </div>
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="flex-1 min-h-12 py-2.5 border border-violet-200 rounded-xl text-sm font-semibold text-slate-500">Cancelar</button>
            <button type="submit" disabled={loading} className="flex-1 min-h-12 py-2.5 bg-violet-600 text-white rounded-xl text-sm font-semibold hover:bg-violet-700 disabled:bg-violet-400 flex items-center justify-center gap-2">
              {loading ? <><Loader2 size={14} className="animate-spin"/>Salvando...</> : "Criar Fornecedor"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

type QuotesMode = "quotes" | "suppliers";

export default function Quotes({ mode = "quotes" }: { mode?: QuotesMode }) {
  const [tab, setTab] = useState<"solicitacoes"|"cotacoes"|"fornecedores"|"ranking">(mode === "suppliers" ? "fornecedores" : "solicitacoes");
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [byCategory, setByCategory] = useState<Record<string, Supplier[]>>({});
  const [loading, setLoading] = useState(true);
  const [loadingRanking, setLoadingRanking] = useState(false);
  const [search, setSearch] = useState("");
  const [showSupplierModal, setShowSupplierModal] = useState(false);
  const [deliveryQuote, setDeliveryQuote] = useState<Quote | null>(null);

  useEffect(() => {
    Promise.all([api.projects.list(), api.suppliers.list()])
      .then(async ([projs, supps]) => {
        setProjects(projs);
        setSuppliers(supps);
        if (projs[0]) setSelectedProject(projs[0]);
        const allQuotes = await Promise.all(projs.slice(0,10).map(p => api.quotes.list(p.id).catch(() => [])));
        setQuotes(allQuotes.flat());
      }).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (mode !== "suppliers" || tab !== "ranking" || Object.keys(byCategory).length > 0) return;
    const frame = requestAnimationFrame(() => {
      setLoadingRanking(true);
      api.suppliersRanking.get()
        .then(data => setByCategory(data.byCategory))
        .finally(() => setLoadingRanking(false));
    });
    return () => cancelAnimationFrame(frame);
  }, [mode, tab, byCategory]);

  const updateQuoteStatus = async (projectId: string, quoteId: string, status: Quote["status"]) => {
    try {
      const updated = await api.quotes.updateStatus(projectId, quoteId, status);
      setQuotes(prev => prev.map(q => q.id === quoteId ? updated : q));
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Não foi possível atualizar a cotação."); // regra de approvalThreshold pode bloquear aqui
    }
  };

  const handleDeliverySaved = (updated: Quote) => {
    setQuotes(prev => prev.map(q => q.id === updated.id ? updated : q));
    setDeliveryQuote(null);
    setByCategory({}); // força recálculo do ranking na próxima visita
  };

  const filteredSuppliers = suppliers.filter(s =>
    !search || s.name.toLowerCase().includes(search.toLowerCase()) || s.category.toLowerCase().includes(search.toLowerCase())
  );

  if (loading) return <div className="flex items-center justify-center h-96"><Loader2 size={28} className="animate-spin text-violet-400"/></div>;

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto">
      {showSupplierModal && <NewSupplierModal onClose={()=>setShowSupplierModal(false)} onCreated={s=>{setSuppliers(p=>[s,...p]);setShowSupplierModal(false);}}/>}
      {deliveryQuote && (
        <DeliveryModal quote={deliveryQuote} projectId={deliveryQuote.projectId}
          onClose={() => setDeliveryQuote(null)} onSaved={handleDeliverySaved}/>
      )}

      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-violet-900">{mode === "suppliers" ? "Fornecedores" : "Cotações"}</h1>
          <p className="text-slate-400 text-sm mt-0.5">{mode === "suppliers" ? "Cadastre parceiros e acompanhe o ranking de desempenho" : "Gerencie solicitações e propostas por projeto"}</p>
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto">
          {tab === "solicitacoes" && projects.length > 1 && (
            <div className="relative">
              <select value={selectedProject?.id ?? ""} onChange={e => setSelectedProject(projects.find(p => p.id === e.target.value) ?? null)}
                className="w-full sm:w-auto min-h-11 appearance-none border border-violet-200 rounded-xl px-3 py-2 text-base sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-violet-400 pr-8">
                {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              <ChevronDown size={13} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"/>
            </div>
          )}
          {tab === "fornecedores" && (
            <button onClick={() => setShowSupplierModal(true)}
              className="min-h-11 flex flex-1 sm:flex-none items-center justify-center gap-2 bg-violet-600 text-white text-sm font-semibold px-4 py-2.5 rounded-xl hover:bg-violet-700 shadow-sm">
              <Plus size={15}/> Novo Fornecedor
            </button>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1 mb-6 bg-violet-50 p-1 rounded-xl w-full sm:w-fit overflow-x-auto scrollbar-hide">
        {(mode === "quotes" ? [
          { id: "solicitacoes", label: "Solicitar Cotação" },
          { id: "cotacoes", label: `Cotações (${quotes.length})` },
        ] : [
          { id: "fornecedores", label: `Fornecedores (${suppliers.length})` },
          { id: "ranking", label: "Ranking", icon: Trophy },
        ] as const).map(t => (
          <button key={t.id} onClick={() => setTab(t.id as typeof tab)}
            className={`min-h-11 px-4 py-2 rounded-lg text-sm whitespace-nowrap font-medium transition-all flex items-center gap-1.5 ${tab===t.id?"bg-white text-violet-700 shadow-sm":"text-slate-500 hover:text-slate-700"}`}>
            {"icon" in t && t.icon && <t.icon size={13}/>}
            {t.label}
          </button>
        ))}
      </div>

      {/* ── SOLICITAR COTAÇÃO ── */}
      {tab === "solicitacoes" && (
        selectedProject ? (
          <QuoteRequestsPanel
            project={selectedProject}
            suppliers={suppliers}
            onChanged={() => {
              // Recarrega cotações quando uma rodada for encerrada/aprovada
              Promise.all(projects.slice(0,10).map(p => api.quotes.list(p.id).catch(() => []))).then(all => setQuotes(all.flat()));
              setByCategory({}); // força recálculo do ranking
            }}
          />
        ) : (
          <div className="text-center py-20">
            <Package size={40} className="text-violet-200 mx-auto mb-4"/>
            <p className="text-slate-400">Nenhum projeto encontrado</p>
          </div>
        )
      )}

      {tab === "cotacoes" && (
        quotes.length === 0 ? (
          <div className="text-center py-20">
            <Package size={40} className="text-violet-200 mx-auto mb-4"/>
            <p className="text-slate-400">Nenhuma cotação ainda</p>
            <p className="text-xs text-slate-400 mt-2">Acesse um projeto e solicite cotações de fornecedores</p>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
              {Object.entries(quoteStatusMap).map(([status, info]) => {
                const count = quotes.filter(q => q.status === status).length;
                const total = quotes.filter(q => q.status === status).reduce((s,q) => s+q.total, 0);
                return (
                  <div key={status} className="bg-white rounded-xl border border-violet-100 p-4">
                    <div className={`inline-flex text-xs px-2 py-0.5 rounded-full border font-medium mb-2 ${info.color}`}>{info.label}</div>
                    <p className="text-xl font-bold text-violet-900">{count}</p>
                    {total > 0 && <p className="text-xs text-slate-400">R$ {total.toLocaleString("pt-BR")}</p>}
                  </div>
                );
              })}
            </div>

            {quotes.map(quote => {
              const project = projects.find(p => p.id === quote.projectId);
              return (
                <div key={quote.id} className="bg-white rounded-2xl border border-violet-100 p-4 sm:p-5">
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 mb-4">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 mb-1 min-w-0">
                        <span className="font-semibold text-violet-900">{quote.supplier?.name}</span>
                        <span className={`text-xs px-2 py-0.5 rounded-full border font-medium ${quoteStatusMap[quote.status]?.color}`}>
                          {quoteStatusMap[quote.status]?.label}
                        </span>
                      </div>
                      <p className="text-sm text-slate-400">Projeto: {project?.name ?? quote.projectId}</p>
                      {quote.validUntil && <p className="text-xs text-slate-400">Válida até: {new Date(quote.validUntil).toLocaleDateString("pt-BR")}</p>}
                      {quote.promisedDeliveryDate && (
                        <p className="text-xs text-slate-400 flex items-center gap-1 mt-0.5">
                          <Truck size={11}/> Prazo prometido: {new Date(quote.promisedDeliveryDate).toLocaleDateString("pt-BR")}
                          {quote.actualDeliveryDate && (
                            <span className={`ml-1 font-medium ${new Date(quote.actualDeliveryDate) <= new Date(quote.promisedDeliveryDate) ? "text-green-600" : "text-amber-600"}`}>
                              · Entregue em {new Date(quote.actualDeliveryDate).toLocaleDateString("pt-BR")}
                              {new Date(quote.actualDeliveryDate) <= new Date(quote.promisedDeliveryDate) ? " (no prazo)" : " (atrasado)"}
                            </span>
                          )}
                        </p>
                      )}
                    </div>
                    <div className="text-left sm:text-right">
                      <p className="text-xl sm:text-2xl font-bold text-violet-900">R$ {quote.total.toLocaleString("pt-BR")}</p>
                      <p className="text-xs text-slate-400">{quote.items?.length ?? 0} itens</p>
                    </div>
                  </div>

                  {(quote.items ?? []).length > 0 && (
                    <div className="bg-violet-50 rounded-xl overflow-x-auto mb-4">
                      <table className="w-full min-w-[520px] text-sm">
                        <thead><tr className="border-b border-violet-100">
                          <th className="text-left p-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Item</th>
                          <th className="text-center p-3 text-xs font-semibold text-slate-500">Qtd</th>
                          <th className="text-right p-3 text-xs font-semibold text-slate-500">Unit.</th>
                          <th className="text-right p-3 text-xs font-semibold text-slate-500">Total</th>
                        </tr></thead>
                        <tbody>
                          {quote.items!.map((item,i) => (
                            <tr key={item.id} className={i<quote.items!.length-1?"border-b border-violet-100":""}>
                              <td className="p-3 text-slate-700">{item.name}</td>
                              <td className="p-3 text-center text-slate-600">{item.qty} {item.unit}</td>
                              <td className="p-3 text-right text-slate-600">R$ {item.unitPrice.toLocaleString("pt-BR")}</td>
                              <td className="p-3 text-right font-semibold text-violet-700">R$ {item.total.toLocaleString("pt-BR")}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {quote.status === "RECEBIDA" && (
                    <div className="flex gap-2">
                      <button onClick={() => updateQuoteStatus(quote.projectId, quote.id, "APROVADA")}
                        className="flex-1 py-2 bg-green-600 text-white text-sm font-semibold rounded-xl hover:bg-green-700">
                        ✓ Aprovar cotação
                      </button>
                      <button onClick={() => updateQuoteStatus(quote.projectId, quote.id, "REJEITADA")}
                        className="flex-1 py-2 border border-red-200 text-red-500 text-sm font-semibold rounded-xl hover:bg-red-50">
                        ✕ Rejeitar
                      </button>
                    </div>
                  )}

                  {quote.status === "APROVADA" && !quote.actualDeliveryDate && (
                    <button onClick={() => setDeliveryQuote(quote)}
                      className="w-full flex items-center justify-center gap-2 py-2 border border-violet-200 text-violet-600 text-sm font-semibold rounded-xl hover:bg-violet-50">
                      <Truck size={14}/> Marcar como entregue
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )
      )}

      {tab === "fornecedores" && (
        <>
          <div className="relative mb-4 max-w-sm">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/>
            <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Buscar fornecedor..."
              className="w-full min-h-12 pl-9 pr-4 py-2.5 border border-violet-100 rounded-xl text-base sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-violet-300 text-slate-700 placeholder-slate-400"/>
          </div>

          {filteredSuppliers.length === 0 ? (
            <div className="text-center py-20">
              <Package size={40} className="text-violet-200 mx-auto mb-4"/>
              <p className="text-slate-400 mb-4">Nenhum fornecedor cadastrado</p>
              <button onClick={() => setShowSupplierModal(true)} className="bg-violet-600 text-white text-sm font-semibold px-5 py-2.5 rounded-xl hover:bg-violet-700">
                Adicionar fornecedor
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredSuppliers.map(supplier => (
                <div key={supplier.id} className="bg-white rounded-2xl border border-violet-100 p-5 hover:border-violet-300 transition-all group">
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <h3 className="font-semibold text-violet-900 group-hover:text-violet-700">{supplier.name}</h3>
                      <span className="text-xs bg-violet-100 text-violet-600 px-2 py-0.5 rounded-full font-medium">{supplier.category}</span>
                    </div>
                    <div className={`text-xs px-2 py-1 rounded-lg font-medium ${supplier.active?"bg-green-100 text-green-600":"bg-slate-100 text-slate-500"}`}>
                      {supplier.active?"ativo":"inativo"}
                    </div>
                  </div>
                  {supplier.rating > 0 && (
                    <div className="flex items-center gap-1 mb-3" title="Rating calculado automaticamente com base em taxa de aprovação e pontualidade — não editável manualmente">
                      {[1,2,3,4,5].map(star => (
                        <Star key={star} size={12} className={star<=Math.floor(supplier.rating)?"text-amber-400 fill-amber-400":"text-slate-200 fill-slate-200"}/>
                      ))}
                      <span className="text-xs text-slate-500 ml-1">{supplier.rating}</span>
                      <span className="text-xs text-slate-300 ml-1">· calculado</span>
                    </div>
                  )}
                  <div className="space-y-1.5 text-xs text-slate-500">
                    {supplier.email && <div className="flex items-center gap-2"><Mail size={11} className="text-violet-400"/><span className="truncate">{supplier.email}</span></div>}
                    {supplier.phone && <div className="flex items-center gap-2"><Phone size={11} className="text-violet-400"/><span>{supplier.phone}</span></div>}
                  </div>
                  <div className="mt-4 pt-3 border-t border-violet-50 flex items-center justify-between text-xs text-slate-400">
                    <span>{supplier._count?.quotes ?? 0} cotações</span>
                    <button className="text-violet-500 hover:text-violet-700 font-medium">Solicitar cotação</button>
                  </div>
                </div>
              ))}
              <button onClick={() => setShowSupplierModal(true)}
                className="flex flex-col items-center justify-center gap-2 border-2 border-dashed border-violet-200 rounded-2xl p-5 text-violet-400 hover:border-violet-400 hover:text-violet-500 transition-all">
                <Plus size={20}/><span className="text-sm font-medium">Adicionar fornecedor</span>
              </button>
            </div>
          )}
        </>
      )}

      {tab === "ranking" && (
        loadingRanking ? (
          <div className="flex items-center justify-center h-64"><Loader2 size={24} className="animate-spin text-violet-400"/></div>
        ) : Object.keys(byCategory).length === 0 ? (
          <div className="text-center py-20">
            <Trophy size={40} className="text-violet-200 mx-auto mb-4"/>
            <p className="text-slate-400">Sem dados suficientes para ranking ainda</p>
            <p className="text-xs text-slate-400 mt-2">Aprove cotações e marque entregas para gerar o ranking automaticamente</p>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="bg-violet-50 border border-violet-100 rounded-xl p-4 text-xs text-violet-600 flex items-start gap-2">
              <Trophy size={14} className="mt-0.5 flex-shrink-0"/>
              <p>Ranking calculado automaticamente: 40% taxa de aprovação + 30% pontualidade de entrega + 30% competitividade. Atualizado a cada cotação aprovada/rejeitada ou entrega confirmada.</p>
            </div>
            {Object.entries(byCategory).map(([category, list]) => (
              <div key={category}>
                <h3 className="font-bold text-violet-900 text-sm mb-3 flex items-center gap-2">
                  <Package size={14} className="text-violet-400"/>{category}
                </h3>
                <div className="space-y-2">
                  {(list as Supplier[]).map((s, i) => (
                    <div key={s.id} className="bg-white rounded-xl border border-violet-100 p-4 flex items-center gap-4 hover:border-violet-300 transition-all">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 ${i===0?"bg-amber-100 text-amber-600":"bg-violet-50 text-violet-500"}`}>
                        {i===0 ? <Trophy size={14}/> : `#${i+1}`}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-slate-700">{s.name}</p>
                        <div className="flex items-center gap-1 mt-0.5">
                          {[1,2,3,4,5].map(star => (
                            <Star key={star} size={10} className={star<=Math.floor(s.rating)?"text-amber-400 fill-amber-400":"text-slate-200 fill-slate-200"}/>
                          ))}
                          <span className="text-xs text-slate-400 ml-1">{s.rating}</span>
                        </div>
                      </div>
                      <div className="flex gap-5 text-center flex-shrink-0">
                        <div>
                          <p className="text-xs text-slate-400 flex items-center gap-1 justify-center"><CheckCircle2 size={10}/>Aprovação</p>
                          <p className="text-sm font-bold text-slate-700">{pct(s.metrics?.approvalRate ?? null)}</p>
                        </div>
                        <div>
                          <p className="text-xs text-slate-400 flex items-center gap-1 justify-center"><Clock size={10}/>Prazo médio</p>
                          <p className="text-sm font-bold text-slate-700">
                            {s.metrics?.avgDeliveryDays != null ? `${Math.round(s.metrics.avgDeliveryDays)}d` : "—"}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-slate-400 flex items-center gap-1 justify-center"><Truck size={10}/>No prazo</p>
                          <p className="text-sm font-bold text-slate-700">{pct(s.metrics?.onTimeRate ?? null)}</p>
                        </div>
                        <div>
                          <p className="text-xs text-slate-400 flex items-center gap-1 justify-center"><TrendingUp size={10}/>Cotações</p>
                          <p className="text-sm font-bold text-slate-700">{s.metrics?.totalQuotes ?? 0}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )
      )}
    </div>
  );
}
