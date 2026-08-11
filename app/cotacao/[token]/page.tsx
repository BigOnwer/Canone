"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  Lock,
  Loader2,
  Package,
  Plus,
  Send,
  Trash2,
  XCircle,
} from "lucide-react";
import BrandLogo from "@/app/components/BrandLogo";
import {
  fromCents,
  lineTotalCents,
  quoteTotals,
  toCents,
  type QuotePricingMode,
} from "@/app/lib/quote-pricing";

const formatCurrency = (cents: number) => new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
}).format(fromCents(cents));
const formatNumber = (value: number) => new Intl.NumberFormat("pt-BR").format(value);

interface RequestItem {
  id?: string;
  name: string;
  qty: number;
  unit: string;
  unitPrice?: number;
  unitPriceCents?: number;
  pricingMode?: QuotePricingMode;
}

interface ResponseItem extends RequestItem {
  unitPriceCents: number;
  pricingMode: QuotePricingMode;
}

interface QuoteData {
  quoteId: string;
  status: string;
  supplier: { id: string; name: string; email: string };
  project: { id: string; name: string; clientName: string };
  studio: { name: string; logoUrl?: string };
  request: { id: string; title: string; deadline?: string; items: RequestItem[] } | null;
  existingItems: RequestItem[];
  notes?: string;
  promisedDeliveryDate?: string;
  validUntil?: string;
  total?: number;
  totalCents?: number;
  freightCents?: number;
  installationCents?: number;
  discountCents?: number;
  taxCents?: number;
  alreadyAnswered: boolean;
  closed: boolean;
}

interface QuoteSummaryProps {
  subtotalCents: number;
  totalCents: number;
  freightCents: number;
  installationCents: number;
  taxCents: number;
  discountCents: number;
}

function MoneyField({ label, value, onChange, help, disabled = false }: {
  label: string;
  value: number;
  onChange: (cents: number) => void;
  help?: string;
  disabled?: boolean;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold text-slate-600">{label}</span>
      <div className="relative">
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">R$</span>
        <input
          type="number"
          min="0"
          step="0.01"
          inputMode="decimal"
          disabled={disabled}
          value={value ? fromCents(value) : ""}
          placeholder="0,00"
          onChange={(event) => onChange(toCents(Number(event.target.value) || 0))}
          className="min-h-12 w-full rounded-xl border border-black/15 bg-white pl-9 pr-3 text-right text-base outline-none focus:border-[#FF4D00] focus:ring-2 focus:ring-[#FF4D00]/20 disabled:bg-slate-50 disabled:text-slate-500 sm:text-sm"
        />
      </div>
      {help && <span className="mt-1 block text-[11px] text-slate-400">{help}</span>}
    </label>
  );
}

function QuoteSummary({
  subtotalCents,
  totalCents,
  freightCents,
  installationCents,
  taxCents,
  discountCents,
}: QuoteSummaryProps) {
  return (
    <section className="rounded-2xl bg-[#0f0f0f] p-5 text-white sm:p-6" aria-label="Resumo da proposta">
      <p className="font-mono-tech text-[9px] tracking-[0.18em] text-[#ff8a57]">RESUMO DA PROPOSTA</p>
      <div className="mt-4 space-y-2.5 text-sm text-white/65">
        <div className="flex justify-between gap-4"><span>Subtotal dos itens</span><span>{formatCurrency(subtotalCents)}</span></div>
        {freightCents > 0 && <div className="flex justify-between gap-4"><span>Frete</span><span>{formatCurrency(freightCents)}</span></div>}
        {installationCents > 0 && <div className="flex justify-between gap-4"><span>Instalação</span><span>{formatCurrency(installationCents)}</span></div>}
        {taxCents > 0 && <div className="flex justify-between gap-4"><span>Impostos</span><span>{formatCurrency(taxCents)}</span></div>}
        {discountCents > 0 && <div className="flex justify-between gap-4 text-emerald-300"><span>Desconto</span><span>− {formatCurrency(discountCents)}</span></div>}
      </div>
      <div className="mt-4 flex items-end justify-between gap-4 border-t border-white/15 pt-4">
        <span className="text-sm font-semibold text-white/70">Total</span>
        <span className="font-display text-2xl font-bold text-[#ff8a57]">{formatCurrency(totalCents)}</span>
      </div>
    </section>
  );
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
    fetch(`/api/cotacao/${token}`)
      .then((response) => response.json())
      .then((quote: QuoteData & { error?: string }) => {
        if (quote.error) {
          setError(quote.error);
          return;
        }
        setData(quote);
        const sourceItems = quote.existingItems?.length ? quote.existingItems : quote.request?.items ?? [];
        setItems(sourceItems.map((item) => ({
          ...item,
          unitPriceCents: item.unitPriceCents ?? toCents(item.unitPrice ?? 0),
          pricingMode: item.pricingMode ?? "UNIT",
        })));
        setDeliveryDate(quote.promisedDeliveryDate?.slice(0, 10) ?? "");
        setNotes(quote.notes ?? "");
        setFreightCents(quote.freightCents ?? 0);
        setInstallationCents(quote.installationCents ?? 0);
        setDiscountCents(quote.discountCents ?? 0);
        setTaxCents(quote.taxCents ?? 0);
        if (quote.validUntil) {
          const days = Math.ceil((new Date(quote.validUntil).getTime() - Date.now()) / 86_400_000);
          if (days > 0) setValidityDays(days);
        }
      })
      .catch(() => setError("Não foi possível carregar a cotação."))
      .finally(() => setLoading(false));
  }, [token]);

  const totals = useMemo(() => {
    try {
      return quoteTotals(items, { freightCents, installationCents, discountCents, taxCents });
    } catch {
      return { subtotalCents: 0, freightCents, installationCents, discountCents, taxCents, totalCents: 0 };
    }
  }, [items, freightCents, installationCents, discountCents, taxCents]);

  const updateItem = (index: number, patch: Partial<ResponseItem>) => {
    if (data?.closed) return;
    setItems((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, ...patch } : item));
  };
  const addItem = () => setItems((current) => [...current, { name: "", qty: 1, unit: "un", unitPriceCents: 0, pricingMode: "UNIT" }]);
  const removeItem = (index: number) => setItems((current) => current.filter((_, itemIndex) => itemIndex !== index));

  const submit = async () => {
    const validItems = items.filter((item) => item.name.trim() && item.qty > 0 && item.unitPriceCents > 0);
    if (!validItems.length) {
      setError("Informe ao menos um item com preço maior que zero.");
      return;
    }
    if (discountCents > totals.subtotalCents + freightCents + installationCents + taxCents) {
      setError("O desconto não pode ser maior que o valor antes do desconto.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const response = await fetch(`/api/cotacao/${token}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: validItems,
          promisedDeliveryDate: deliveryDate || undefined,
          validityDays,
          notes: notes.trim() || undefined,
          freightCents,
          installationCents,
          discountCents,
          taxCents,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Erro ao enviar proposta.");
      setSubmitted(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Erro ao enviar proposta.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className="flex min-h-screen items-center justify-center bg-[#f5f3ef]"><Loader2 size={28} className="animate-spin text-[#FF4D00]" /></div>;
  if (error && !data) return <div className="flex min-h-screen items-center justify-center bg-[#f5f3ef] p-6"><div className="w-full max-w-sm rounded-2xl border border-red-100 bg-white p-8 text-center"><XCircle size={44} className="mx-auto mb-4 text-red-400" /><h1 className="text-xl font-bold">Link indisponível</h1><p className="mt-2 text-sm text-slate-500">{error}</p></div></div>;
  if (!data) return null;
  if (submitted) return <div className="flex min-h-screen items-center justify-center bg-[#f5f3ef] p-5"><div className="w-full max-w-sm rounded-3xl border border-emerald-200 bg-white p-7 text-center shadow-xl sm:p-8"><div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50"><CheckCircle2 size={36} className="text-emerald-600" /></div><h1 className="font-display text-2xl font-bold">Proposta enviada</h1><p className="mt-2 text-sm leading-6 text-slate-500">{data.studio.name} recebeu sua proposta de <strong className="text-slate-800">{formatCurrency(totals.totalCents)}</strong>.</p></div></div>;

  const isClosed = data.closed;
  const submitLabel = data.alreadyAnswered ? "Reenviar proposta" : "Enviar proposta";
  const summaryProps: QuoteSummaryProps = {
    subtotalCents: totals.subtotalCents,
    totalCents: totals.totalCents,
    freightCents,
    installationCents,
    taxCents,
    discountCents,
  };

  return (
    <div className="min-h-screen bg-[#f5f3ef] text-[#0f0f0f]">
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0f0f0f]/95 text-white backdrop-blur-lg">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <BrandLogo size={34} className="h-[34px] w-[34px] flex-none" />
            <div className="min-w-0">
              <p className="truncate font-display text-sm font-bold">{data.studio.name}</p>
              <p className="truncate text-[9px] uppercase tracking-[0.16em] text-white/45">Resposta de cotação</p>
            </div>
          </div>
          <span className="flex flex-none items-center gap-1.5 text-[10px] font-medium text-white/55 sm:text-xs"><Lock size={12} /> <span className="hidden sm:inline">Link </span>privado</span>
        </div>
      </header>

      <main className={`mx-auto grid max-w-6xl gap-5 px-4 pt-5 sm:px-6 sm:pt-8 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-6 ${isClosed ? "pb-10" : "pb-32 lg:pb-12"}`}>
        <div className="min-w-0 space-y-4 sm:space-y-5">
          {isClosed && <div className="rounded-2xl border border-slate-200 bg-slate-100 p-4 text-sm leading-6 text-slate-600"><Lock size={15} className="mr-2 inline" />Esta cotação foi encerrada e não pode mais ser alterada.</div>}
          {data.alreadyAnswered && !isClosed && <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-800"><AlertCircle size={15} className="mr-2 inline" />Revise os valores e reenvie enquanto a rodada estiver aberta.</div>}

          <section className="rounded-2xl border border-black/10 bg-white p-5 sm:p-6">
            <p className="font-mono-tech text-[9px] tracking-[0.18em] text-[#FF4D00]">PROPOSTA COMERCIAL</p>
            <h1 className="mt-2 font-display text-xl font-bold leading-tight sm:text-2xl">{data.request?.title ?? "Solicitação de cotação"}</h1>
            <p className="mt-2 text-sm leading-6 text-slate-500">Projeto: <strong className="text-slate-700">{data.project.name}</strong><span className="hidden sm:inline"> · Cliente: {data.project.clientName}</span></p>
            <div className="mt-4 grid gap-2 text-xs sm:flex sm:flex-wrap">
              <span className="flex min-h-10 items-center gap-2 rounded-xl bg-[#fff8f4] px-3"><Package size={14} className="text-[#FF4D00]" />Fornecedor: <strong className="truncate">{data.supplier.name}</strong></span>
              {data.request?.deadline && <span className="flex min-h-10 items-center gap-2 rounded-xl bg-amber-50 px-3 text-amber-800"><Calendar size={14} />Responder até {new Date(data.request.deadline).toLocaleDateString("pt-BR")}</span>}
            </div>
          </section>

          <section className="overflow-hidden rounded-2xl border border-black/10 bg-white">
            <div className="flex min-h-16 items-center justify-between gap-3 border-b border-black/10 px-4 sm:px-5">
              <div><h2 className="flex items-center gap-2 font-display font-bold"><Package size={17} className="text-[#FF4D00]" />Itens da cotação</h2><p className="mt-0.5 text-[11px] text-slate-400">Informe os valores de cada item solicitado.</p></div>
              {!isClosed && <button onClick={addItem} className="flex min-h-10 flex-none items-center gap-1 rounded-xl bg-[#fff8f4] px-3 text-xs font-bold text-[#d93f00]"><Plus size={14} />Extra</button>}
            </div>

            <div className="space-y-3 p-3 sm:space-y-4 sm:p-5">
              {items.map((item, index) => {
                const lineTotal = lineTotalCents(item);
                const isExtra = index >= (data.request?.items.length ?? 0);
                return (
                  <article key={`${item.id ?? "extra"}-${index}`} className="rounded-2xl border border-black/10 p-4">
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_110px_140px]">
                      <label className="sm:col-span-2 lg:col-span-1">
                        <span className="mb-1.5 block text-xs font-semibold text-slate-600">Item</span>
                        {isExtra && !isClosed
                          ? <input value={item.name} onChange={(event) => updateItem(index, { name: event.target.value })} placeholder="Descrição do item" className="min-h-12 w-full rounded-xl border border-black/15 px-3 text-base outline-none focus:border-[#FF4D00] focus:ring-2 focus:ring-[#FF4D00]/20 sm:text-sm" />
                          : <p className="min-h-10 py-2 text-sm font-semibold leading-5">{item.name}</p>}
                      </label>
                      <div>
                        <span className="mb-1.5 block text-xs font-semibold text-slate-600">Quantidade</span>
                        <p className="py-2 text-sm">{formatNumber(item.qty)} {item.unit}</p>
                      </div>
                      <label>
                        <span className="mb-1.5 block text-xs font-semibold text-slate-600">Cobrança</span>
                        {isClosed
                          ? <p className="py-2 text-sm">{item.pricingMode === "FIXED" ? "Preço fechado" : "Por unidade"}</p>
                          : <select value={item.pricingMode} onChange={(event) => updateItem(index, { pricingMode: event.target.value as QuotePricingMode })} className="min-h-11 w-full rounded-xl border border-black/15 bg-white px-3 text-sm outline-none focus:border-[#FF4D00] focus:ring-2 focus:ring-[#FF4D00]/20"><option value="UNIT">Por unidade</option><option value="FIXED">Preço fechado</option></select>}
                      </label>
                      <div className="sm:col-span-2 lg:col-span-3">
                        <MoneyField label={item.pricingMode === "FIXED" ? "Preço fechado" : "Preço unitário"} value={item.unitPriceCents} onChange={(unitPriceCents) => updateItem(index, { unitPriceCents })} disabled={isClosed} />
                      </div>
                    </div>
                    <div className="mt-4 grid grid-cols-[1fr_auto] items-end gap-3 border-t border-black/10 pt-3">
                      <span className="text-[11px] leading-4 text-slate-500">{item.pricingMode === "UNIT" ? `${formatNumber(item.qty)} ${item.unit} × ${formatCurrency(item.unitPriceCents)}` : "Valor único para este item"}</span>
                      <div className="flex items-center gap-3"><span className="text-right text-sm font-bold">{formatCurrency(lineTotal)}</span>{isExtra && !isClosed && <button onClick={() => removeItem(index)} title="Remover item" aria-label={`Remover ${item.name || "item extra"}`} className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-50 text-red-500"><Trash2 size={15} /></button>}</div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>

          {!isClosed && (
            <section className="rounded-2xl border border-black/10 bg-white p-4 sm:p-6">
              <h2 className="font-display font-bold">Condições e ajustes</h2>
              <p className="mt-1 text-xs text-slate-400">Complete os detalhes comerciais da sua proposta.</p>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <label>
                  <span className="mb-1.5 block text-xs font-semibold text-slate-600"><Clock size={12} className="mr-1 inline" />Prazo de entrega</span>
                  <input type="date" value={deliveryDate} onChange={(event) => setDeliveryDate(event.target.value)} className="min-h-12 w-full rounded-xl border border-black/15 bg-white px-3 text-base outline-none focus:border-[#FF4D00] focus:ring-2 focus:ring-[#FF4D00]/20 sm:text-sm" />
                </label>
                <label>
                  <span className="mb-1.5 block text-xs font-semibold text-slate-600">Validade da proposta</span>
                  <select value={validityDays} onChange={(event) => setValidityDays(Number(event.target.value))} className="min-h-12 w-full rounded-xl border border-black/15 bg-white px-3 text-base outline-none focus:border-[#FF4D00] focus:ring-2 focus:ring-[#FF4D00]/20 sm:text-sm"><option value={15}>15 dias</option><option value={30}>30 dias</option><option value={60}>60 dias</option><option value={90}>90 dias</option></select>
                </label>
                <MoneyField label="Frete" value={freightCents} onChange={setFreightCents} />
                <MoneyField label="Instalação / montagem" value={installationCents} onChange={setInstallationCents} />
                <MoneyField label="Impostos" value={taxCents} onChange={setTaxCents} />
                <MoneyField label="Desconto" value={discountCents} onChange={setDiscountCents} help="Será subtraído do total." />
              </div>
              <label className="mt-4 block">
                <span className="mb-1.5 block text-xs font-semibold text-slate-600">Observações e condições</span>
                <textarea value={notes} onChange={(event) => setNotes(event.target.value)} rows={4} placeholder="Pagamento, garantia, escopo da instalação e demais condições." className="w-full resize-none rounded-xl border border-black/15 px-3 py-3 text-base outline-none focus:border-[#FF4D00] focus:ring-2 focus:ring-[#FF4D00]/20 sm:text-sm" />
              </label>
            </section>
          )}

          <div className="lg:hidden"><QuoteSummary {...summaryProps} /></div>
          {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-center text-sm text-red-600"><AlertCircle size={14} className="mr-1 inline" />{error}</p>}
        </div>

        <aside className="hidden lg:block">
          <div className="sticky top-24 space-y-3">
            <QuoteSummary {...summaryProps} />
            {!isClosed && <button onClick={submit} disabled={submitting || totals.totalCents <= 0} className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-[#FF4D00] px-4 text-sm font-bold text-white transition-colors hover:bg-[#d93f00] disabled:cursor-not-allowed disabled:bg-[#ffae8b]">{submitting ? <><Loader2 size={18} className="animate-spin" />Enviando...</> : <><Send size={18} />{submitLabel}</>}</button>}
            <p className="flex items-center justify-center gap-1.5 text-[10px] text-black/40"><Lock size={11} />Seus dados são enviados com segurança.</p>
          </div>
        </aside>
      </main>

      {!isClosed && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-black/10 bg-white/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 shadow-[0_-8px_30px_rgba(0,0,0,.08)] backdrop-blur-lg lg:hidden">
          <div className="mx-auto flex max-w-6xl items-center gap-3">
            <div className="min-w-0 flex-1"><p className="text-[10px] uppercase tracking-wider text-slate-400">Total</p><p className="truncate font-display text-lg font-bold">{formatCurrency(totals.totalCents)}</p></div>
            <button onClick={submit} disabled={submitting || totals.totalCents <= 0} className="flex min-h-12 flex-[1.6] items-center justify-center gap-2 rounded-xl bg-[#FF4D00] px-3 text-sm font-bold text-white disabled:bg-[#ffae8b]">{submitting ? <Loader2 size={18} className="animate-spin" /> : <Send size={17} />}{submitting ? "Enviando..." : submitLabel}</button>
          </div>
        </div>
      )}
    </div>
  );
}
