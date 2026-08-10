"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, CircleDollarSign, Loader2, MailCheck, Plus, RotateCcw, XCircle } from "lucide-react";
import { api, type ProjectInvoice } from "@/app/lib/api-client";

type Props = { projectId: string };
const money = (cents: number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(cents / 100);
const toCents = (value: string) => Math.round((Number(value.replace(",", ".")) || 0) * 100);
const formatDate = (value: string) => new Date(`${value.slice(0, 10)}T12:00:00`).toLocaleDateString("pt-BR");

export default function ReceivablesPanel({ projectId }: Props) {
  const [invoices, setInvoices] = useState<ProjectInvoice[]>([]);
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [paymentInstructions, setPaymentInstructions] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    api.invoices.list(projectId)
      .then((items) => { if (active) setInvoices(items); })
      .catch((reason) => { if (active) setError(reason.message ?? "Não foi possível carregar as cobranças."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [projectId]);

  const summary = useMemo(() => invoices.reduce((total, invoice) => {
    if (invoice.status === "PAID") total.paid += invoice.amountCents;
    if (invoice.status === "PENDING") total.open += invoice.amountCents;
    if (invoice.overdue) total.overdue += invoice.amountCents;
    return total;
  }, { paid: 0, open: 0, overdue: 0 }), [invoices]);

  const create = async (event: FormEvent) => {
    event.preventDefault(); setError("");
    if (toCents(amount) <= 0) { setError("Informe um valor maior que zero."); return; }
    setSaving(true);
    try {
      const invoice = await api.invoices.create(projectId, { description: description.trim(), amountCents: toCents(amount), dueDate, paymentInstructions: paymentInstructions.trim() || undefined });
      setInvoices((current) => [...current, invoice].sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime()));
      setDescription(""); setAmount(""); setDueDate(""); setPaymentInstructions("");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Não foi possível criar a cobrança."); }
    finally { setSaving(false); }
  };

  const updateStatus = async (invoice: ProjectInvoice, action: "markPaid" | "reopen" | "void") => {
    setError("");
    try {
      const updated = await api.invoices.updateStatus(projectId, invoice.id, action);
      setInvoices((current) => current.map((item) => item.id === invoice.id ? { ...item, ...updated, overdue: action === "reopen" && new Date(updated.dueDate) < new Date() } : item));
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Não foi possível atualizar a cobrança."); }
  };

  return <section className="bg-white/90 border border-black/10 clip-corner overflow-hidden">
    <div className="p-5 border-b border-black/10">
      <p className="font-mono-tech text-[10px] tracking-[.15em] text-[#FF4D00]">CASH FLOW / RECEIVABLES</p>
      <h2 className="font-display font-bold mt-1 flex items-center gap-2"><CircleDollarSign size={18} className="text-[#FF4D00]" />Contas a receber</h2>
      <p className="text-sm text-slate-500 mt-1">Acompanhe parcelas do cliente sem misturar com o billing do Canonê.</p>
      <p className="mt-3 flex items-center gap-2 text-xs text-slate-500"><MailCheck size={14} className="text-[#FF4D00]" />Lembretes automáticos: até 3 dias antes, no vencimento e após 3 e 10 dias de atraso.</p>
    </div>
    <div className="grid sm:grid-cols-3 gap-px bg-black/10 border-b border-black/10">
      {[{ label: "Em aberto", value: summary.open, tone: "text-[#0f0f0f]" }, { label: "Em atraso", value: summary.overdue, tone: "text-red-700" }, { label: "Recebido", value: summary.paid, tone: "text-emerald-700" }].map((item) => <div key={item.label} className="bg-white p-4"><p className="text-xs text-slate-500">{item.label}</p><p className={`font-display text-xl font-bold mt-1 ${item.tone}`}>{money(item.value)}</p></div>)}
    </div>
    <form onSubmit={create} className="p-5 grid gap-3 md:grid-cols-[1fr_140px_150px_auto] bg-[#fff8f4]">
      <label className="text-xs font-semibold text-slate-600">Parcela / cobrança<input required minLength={3} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Ex.: 2ª parcela do projeto executivo" className="mt-1.5 w-full bg-white border border-black/15 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#FF4D00]/50" /></label>
      <label className="text-xs font-semibold text-slate-600">Valor (R$)<input required type="number" min="0.01" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="0,00" className="mt-1.5 w-full bg-white border border-black/15 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#FF4D00]/50" /></label>
      <label className="text-xs font-semibold text-slate-600">Vencimento<input required type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} className="mt-1.5 w-full bg-white border border-black/15 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#FF4D00]/50" /></label>
      <button disabled={saving} className="self-end h-9 bg-[#0f0f0f] hover:bg-[#FF4D00] disabled:opacity-50 px-3 text-white text-xs font-semibold flex items-center gap-1.5">{saving ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />}Criar</button>
      <label className="text-xs font-semibold text-slate-600 md:col-span-4">Instruções de pagamento (opcional)<textarea value={paymentInstructions} onChange={(event) => setPaymentInstructions(event.target.value)} placeholder="Ex.: chave PIX, dados bancários ou orientação de pagamento." rows={2} className="mt-1.5 w-full bg-white border border-black/15 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#FF4D00]/50" /></label>
    </form>
    {error && <p className="mx-5 mt-4 text-sm text-red-700 flex gap-2"><AlertTriangle size={16} />{error}</p>}
    <div className="divide-y divide-black/10">
      {loading ? <div className="p-8 flex justify-center"><Loader2 size={20} className="animate-spin text-[#FF4D00]" /></div> : invoices.length ? invoices.map((invoice) => {
        const label = invoice.status === "PAID" ? "Recebida" : invoice.status === "VOID" ? "Cancelada" : invoice.overdue ? "Em atraso" : "Em aberto";
        const badge = invoice.status === "PAID" ? "bg-emerald-50 text-emerald-700 border-emerald-200" : invoice.status === "VOID" ? "bg-slate-100 text-slate-500 border-slate-200" : invoice.overdue ? "bg-red-50 text-red-700 border-red-200" : "bg-amber-50 text-amber-800 border-amber-200";
        const lastReminder = invoice.reminders?.[0];
        return <article key={invoice.id} className="p-5 flex flex-col sm:flex-row sm:items-center gap-3"><div className="flex-1"><p className="font-semibold text-sm text-[#0f0f0f]">{invoice.description}</p><p className="text-xs text-slate-500 mt-1">Vencimento: {formatDate(invoice.dueDate)}{invoice.paidAt ? ` · Pago em ${formatDate(invoice.paidAt)}` : ""}</p>{lastReminder && <p className="text-xs text-slate-400 mt-1 flex items-center gap-1"><MailCheck size={12} />Último lembrete: {formatDate(lastReminder.sentAt)}</p>}</div><p className="font-display font-bold">{money(invoice.amountCents)}</p><span className={`border px-2.5 py-1.5 text-xs font-semibold ${badge}`}>{label}</span><div className="flex gap-2">{invoice.status === "PENDING" && <button onClick={() => void updateStatus(invoice, "markPaid")} className="text-xs font-semibold text-emerald-700 border border-emerald-200 px-2.5 py-1.5 hover:bg-emerald-50 flex gap-1"><CheckCircle2 size={13} />Baixar</button>}{invoice.status === "PAID" && <button onClick={() => void updateStatus(invoice, "reopen")} className="text-xs font-semibold text-slate-600 border border-slate-200 px-2.5 py-1.5 hover:bg-slate-50 flex gap-1"><RotateCcw size={13} />Reabrir</button>}{invoice.status === "PENDING" && <button onClick={() => void updateStatus(invoice, "void")} title="Cancelar cobrança" className="text-slate-400 hover:text-red-600"><XCircle size={17} /></button>}</div></article>;
      }) : <p className="p-8 text-center text-sm text-slate-500">Nenhuma cobrança registrada para este projeto.</p>}
    </div>
  </section>;
}
