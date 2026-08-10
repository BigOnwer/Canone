"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { AlertCircle, Building2, Calendar, CheckCircle2, Clock, Lock, Loader2, Package, Plus, Send, Trash2, XCircle } from "lucide-react";
import { fromCents, lineTotalCents, quoteTotals, toCents, type QuotePricingMode } from "@/app/lib/quote-pricing";

const formatCurrency = (cents: number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(fromCents(cents));
const formatNumber = (value: number) => new Intl.NumberFormat("pt-BR").format(value);

interface RequestItem { id?: string; name: string; qty: number; unit: string; unitPrice?: number; unitPriceCents?: number; pricingMode?: QuotePricingMode; }
interface ResponseItem extends RequestItem { unitPriceCents: number; pricingMode: QuotePricingMode; }
interface QuoteData {
  quoteId: string; status: string; supplier: { id: string; name: string; email: string };
  project: { id: string; name: string; clientName: string }; studio: { name: string; logoUrl?: string };
  request: { id: string; title: string; deadline?: string; items: RequestItem[] } | null;
  existingItems: RequestItem[];
  notes?: string; promisedDeliveryDate?: string; validUntil?: string; total?: number; totalCents?: number;
  freightCents?: number; installationCents?: number; discountCents?: number; taxCents?: number;
  alreadyAnswered: boolean; closed: boolean;
}

function MoneyField({ label, value, onChange, help, disabled = false }: { label: string; value: number; onChange: (cents: number) => void; help?: string; disabled?: boolean }) {
  return <label className="block"><span className="block text-xs font-semibold text-slate-600 mb-1.5">{label}</span><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">R$</span><input type="number" min="0" step="0.01" inputMode="decimal" disabled={disabled} value={value ? fromCents(value) : ""} placeholder="0,00" onChange={(event) => onChange(toCents(Number(event.target.value) || 0))} className="w-full border border-black/15 rounded-xl pl-9 pr-3 py-2.5 text-sm text-right outline-none focus:ring-2 focus:ring-[#FF4D00]/50 disabled:bg-slate-50 disabled:text-slate-500" /></div>{help && <span className="block text-[11px] text-slate-400 mt-1">{help}</span>}</label>;
}

export default function SupplierQuotePage() {
  const { token } = useParams<{ token: string }>();
  const [data, setData] = useState<QuoteData | null>(null);
  const [items, setItems] = useState<ResponseItem[]>([]);
  const [deliveryDate, setDeliveryDate] = useState("");
  const [validityDays, setValidityDays] = useState(30);
  const [notes, setNotes] = useState("");
  const [freightCents, setFreightCents] = useState(0);
  const [installationCents, setInstallationCents] = useState(0);
  const [discountCents, setDiscountCents] = useState(0);
  const [taxCents, setTaxCents] = useState(0);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch(`/api/cotacao/${token}`).then((response) => response.json()).then((quote: QuoteData & { error?: string }) => {
      if (quote.error) { setError(quote.error); return; }
      setData(quote);
      const sourceItems = quote.existingItems?.length ? quote.existingItems : quote.request?.items ?? [];
      setItems(sourceItems.map((item) => ({ ...item, unitPriceCents: item.unitPriceCents ?? toCents(item.unitPrice ?? 0), pricingMode: item.pricingMode ?? "UNIT" })));
      setDeliveryDate(quote.promisedDeliveryDate?.slice(0, 10) ?? "");
      setNotes(quote.notes ?? "");
      setFreightCents(quote.freightCents ?? 0); setInstallationCents(quote.installationCents ?? 0); setDiscountCents(quote.discountCents ?? 0); setTaxCents(quote.taxCents ?? 0);
      if (quote.validUntil) { const days = Math.ceil((new Date(quote.validUntil).getTime() - Date.now()) / 86_400_000); if (days > 0) setValidityDays(days); }
    }).catch(() => setError("Não foi possível carregar a cotação.")).finally(() => setLoading(false));
  }, [token]);

  const totals = useMemo(() => {
    try { return quoteTotals(items, { freightCents, installationCents, discountCents, taxCents }); }
    catch { return { subtotalCents: 0, freightCents, installationCents, discountCents, taxCents, totalCents: 0 }; }
  }, [items, freightCents, installationCents, discountCents, taxCents]);

  const updateItem = (index: number, patch: Partial<ResponseItem>) => {
    if (data?.closed) return;
    setItems((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, ...patch } : item));
  };
  const addItem = () => setItems((current) => [...current, { name: "", qty: 1, unit: "un", unitPriceCents: 0, pricingMode: "UNIT" }]);
  const removeItem = (index: number) => setItems((current) => current.filter((_, itemIndex) => itemIndex !== index));

  const submit = async () => {
    const validItems = items.filter((item) => item.name.trim() && item.qty > 0 && item.unitPriceCents > 0);
    if (!validItems.length) { setError("Informe ao menos um item com preço maior que zero."); return; }
    if (discountCents > totals.subtotalCents + freightCents + installationCents + taxCents) { setError("O desconto não pode ser maior que o valor antes do desconto."); return; }
    setSubmitting(true); setError("");
    try {
      const response = await fetch(`/api/cotacao/${token}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ items: validItems, promisedDeliveryDate: deliveryDate || undefined, validityDays, notes: notes.trim() || undefined, freightCents, installationCents, discountCents, taxCents }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Erro ao enviar proposta.");
      setSubmitted(true);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Erro ao enviar proposta."); }
    finally { setSubmitting(false); }
  };

  if (loading) return <div className="min-h-screen bg-[#f5f3ef] flex items-center justify-center"><Loader2 size={28} className="animate-spin text-[#FF4D00]" /></div>;
  if (error && !data) return <div className="min-h-screen bg-[#f5f3ef] flex items-center justify-center p-6"><div className="bg-white rounded-2xl p-8 max-w-sm text-center border border-red-100"><XCircle size={44} className="text-red-400 mx-auto mb-4" /><h1 className="font-bold text-xl">Link indisponível</h1><p className="text-slate-500 text-sm mt-2">{error}</p></div></div>;
  if (!data) return null;
  if (submitted) return <div className="min-h-screen bg-[#f5f3ef] flex items-center justify-center p-6"><div className="bg-white rounded-2xl p-8 max-w-sm text-center border border-emerald-200 shadow-xl"><CheckCircle2 size={40} className="text-emerald-600 mx-auto mb-4" /><h1 className="font-bold text-xl">Proposta enviada</h1><p className="text-slate-500 text-sm mt-2">{data.studio.name} recebeu sua proposta de <strong>{formatCurrency(totals.totalCents)}</strong>.</p></div></div>;

  const isClosed = data.closed;
  return <div className="min-h-screen bg-[#f5f3ef] text-[#0f0f0f]"><header className="bg-[#0f0f0f] text-white sticky top-0 z-40"><div className="max-w-3xl mx-auto px-6 h-16 flex items-center justify-between"><div className="flex items-center gap-3"><div className="w-8 h-8 bg-[#FF4D00] flex items-center justify-center"><Building2 size={15} /></div><div><p className="text-[10px] uppercase tracking-widest text-white/50">Solicitação de cotação</p><p className="text-sm font-bold">{data.studio.name}</p></div></div><span className="text-xs text-white/60 flex gap-1.5 items-center"><Lock size={11} /> Link privado</span></div></header>
    <main className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-5">
      {isClosed && <div className="bg-slate-100 border border-slate-200 rounded-2xl p-4 text-sm text-slate-600"><Lock size={15} className="inline mr-2" />Esta cotação foi encerrada e não pode mais ser alterada.</div>}
      {data.alreadyAnswered && !isClosed && <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-sm text-amber-800"><AlertCircle size={15} className="inline mr-2" />Você pode revisar e reenviar sua proposta enquanto a rodada estiver aberta.</div>}
      <section className="bg-white rounded-2xl border border-black/10 p-6"><p className="font-mono-tech text-[10px] tracking-widest text-[#FF4D00]">PROPOSTA COMERCIAL</p><h1 className="font-display text-2xl font-bold mt-2">{data.request?.title ?? "Solicitação de cotação"}</h1><p className="text-sm text-slate-500 mt-1">Projeto: <strong>{data.project.name}</strong> · Cliente: {data.project.clientName}</p><div className="flex gap-3 flex-wrap mt-4 text-xs"><span className="bg-[#fff8f4] px-3 py-2 rounded-lg"><Package size={13} className="inline mr-1.5 text-[#FF4D00]" />Fornecedor: <strong>{data.supplier.name}</strong></span>{data.request?.deadline && <span className="bg-amber-50 text-amber-800 px-3 py-2 rounded-lg"><Calendar size={13} className="inline mr-1.5" />Responder até {new Date(data.request.deadline).toLocaleDateString("pt-BR")}</span>}</div></section>
      <section className="bg-white rounded-2xl border border-black/10 overflow-hidden"><div className="flex items-center justify-between p-5 border-b border-black/10"><h2 className="font-display font-bold flex items-center gap-2"><Package size={16} className="text-[#FF4D00]" />Itens da cotação</h2>{!isClosed && <button onClick={addItem} className="text-xs font-semibold text-[#d93f00] hover:underline"><Plus size={13} className="inline" /> Item extra</button>}</div><div className="p-5 space-y-4">{items.map((item, index) => { const lineTotal = lineTotalCents(item); const isExtra = index >= (data.request?.items.length ?? 0); return <div key={`${item.id ?? "extra"}-${index}`} className="border border-black/10 rounded-xl p-4"><div className="grid sm:grid-cols-[1fr_90px_100px_150px] gap-3 items-end"><label><span className="block text-xs font-semibold text-slate-600 mb-1.5">Item</span>{isExtra && !isClosed ? <input value={item.name} onChange={(event) => updateItem(index, { name: event.target.value })} placeholder="Descrição" className="w-full border border-black/15 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#FF4D00]/50" /> : <p className="py-2 text-sm font-medium">{item.name}</p>}</label><label><span className="block text-xs font-semibold text-slate-600 mb-1.5">Quantidade</span><p className="py-2 text-sm">{formatNumber(item.qty)} {item.unit}</p></label><label><span className="block text-xs font-semibold text-slate-600 mb-1.5">Cobrança</span>{isClosed ? <p className="py-2 text-sm">{item.pricingMode === "FIXED" ? "Preço fechado" : "Por unidade"}</p> : <select value={item.pricingMode} onChange={(event) => updateItem(index, { pricingMode: event.target.value as QuotePricingMode })} className="w-full border border-black/15 rounded-lg px-2 py-2 text-xs bg-white outline-none focus:ring-2 focus:ring-[#FF4D00]/50"><option value="UNIT">Por unidade</option><option value="FIXED">Preço fechado</option></select>}</label><MoneyField label={item.pricingMode === "FIXED" ? "Preço fechado" : "Preço unitário"} value={item.unitPriceCents} onChange={(unitPriceCents) => updateItem(index, { unitPriceCents })} /></div><div className="flex justify-between items-center border-t border-black/10 mt-3 pt-3"><span className="text-xs text-slate-500">{item.pricingMode === "UNIT" ? `${formatNumber(item.qty)} ${item.unit} × ${formatCurrency(item.unitPriceCents)}` : "Valor único para este item"}</span><span className="font-bold text-sm">Subtotal: {formatCurrency(lineTotal)}</span>{isExtra && !isClosed && <button onClick={() => removeItem(index)} title="Remover item" className="text-red-500"><Trash2 size={14} /></button>}</div></div>; })}</div></section>
      {!isClosed && <section className="bg-white rounded-2xl border border-black/10 p-6"><h2 className="font-display font-bold">Condições e ajustes</h2><div className="grid sm:grid-cols-2 gap-4 mt-4"><label><span className="block text-xs font-semibold text-slate-600 mb-1.5"><Clock size={12} className="inline mr-1" />Prazo de entrega</span><input type="date" value={deliveryDate} onChange={(event) => setDeliveryDate(event.target.value)} className="w-full border border-black/15 rounded-xl px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[#FF4D00]/50" /></label><label><span className="block text-xs font-semibold text-slate-600 mb-1.5">Validade da proposta</span><select value={validityDays} onChange={(event) => setValidityDays(Number(event.target.value))} className="w-full border border-black/15 rounded-xl px-3 py-2.5 text-sm bg-white outline-none focus:ring-2 focus:ring-[#FF4D00]/50"><option value={15}>15 dias</option><option value={30}>30 dias</option><option value={60}>60 dias</option><option value={90}>90 dias</option></select></label><MoneyField label="Frete" value={freightCents} onChange={setFreightCents} /><MoneyField label="Instalação / montagem" value={installationCents} onChange={setInstallationCents} /><MoneyField label="Impostos" value={taxCents} onChange={setTaxCents} /><MoneyField label="Desconto" value={discountCents} onChange={setDiscountCents} help="Será subtraído do total." /></div><label className="block mt-4"><span className="block text-xs font-semibold text-slate-600 mb-1.5">Observações e condições</span><textarea value={notes} onChange={(event) => setNotes(event.target.value)} rows={3} placeholder="Pagamento, garantia, escopo da instalação e demais condições." className="w-full border border-black/15 rounded-xl px-3 py-2.5 text-sm resize-none outline-none focus:ring-2 focus:ring-[#FF4D00]/50" /></label></section>}
      <section className="bg-[#0f0f0f] text-white rounded-2xl p-6"><div className="space-y-2 text-sm text-white/70"><div className="flex justify-between"><span>Subtotal dos itens</span><span>{formatCurrency(totals.subtotalCents)}</span></div>{freightCents > 0 && <div className="flex justify-between"><span>Frete</span><span>{formatCurrency(freightCents)}</span></div>}{installationCents > 0 && <div className="flex justify-between"><span>Instalação</span><span>{formatCurrency(installationCents)}</span></div>}{taxCents > 0 && <div className="flex justify-between"><span>Impostos</span><span>{formatCurrency(taxCents)}</span></div>}{discountCents > 0 && <div className="flex justify-between text-emerald-300"><span>Desconto</span><span>− {formatCurrency(discountCents)}</span></div>}</div><div className="flex justify-between border-t border-white/15 mt-4 pt-4"><span className="font-display font-bold text-lg">Total da proposta</span><span className="font-display font-bold text-2xl text-[#ff8a57]">{formatCurrency(totals.totalCents)}</span></div></section>
      {!isClosed && <><button onClick={submit} disabled={submitting || totals.totalCents <= 0} className="w-full py-4 bg-[#FF4D00] hover:bg-[#d93f00] disabled:bg-[#ffae8b] text-white font-bold rounded-2xl flex items-center justify-center gap-2">{submitting ? <><Loader2 size={18} className="animate-spin" />Enviando proposta...</> : <><Send size={18} />{data.alreadyAnswered ? "Reenviar proposta atualizada" : "Enviar proposta"}</>}</button>{error && <p className="text-center text-sm text-red-600"><AlertCircle size={14} className="inline mr-1" />{error}</p>}</>}</main></div>;
}
