"use client";

import { FormEvent, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Clock3, Loader2, Plus, XCircle } from "lucide-react";
import { api, type ChangeRequest } from "@/app/lib/api-client";

type Props = { projectId: string };

const status = {
  PENDING: { label: "Aguardando cliente", className: "bg-amber-50 text-amber-800 border-amber-200", Icon: Clock3 },
  APPROVED: { label: "Aprovada", className: "bg-emerald-50 text-emerald-700 border-emerald-200", Icon: CheckCircle2 },
  REJECTED: { label: "Recusada", className: "bg-red-50 text-red-700 border-red-200", Icon: XCircle },
};

const initialForm = { title: "", description: "", impactHours: "0", impactAmount: "0", impactDays: "0" };

export default function ChangeRequestsPanel({ projectId }: Props) {
  const [changes, setChanges] = useState<ChangeRequest[]>([]);
  const [form, setForm] = useState(initialForm);
  const [creating, setCreating] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    api.changeRequests.list(projectId).then((items) => active && setChanges(items)).catch((reason) => active && setError(reason.message ?? "Não foi possível carregar alterações.")).finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [projectId]);

  const create = async (event: FormEvent) => {
    event.preventDefault(); setError(""); setCreating(true);
    try {
      const change = await api.changeRequests.create(projectId, {
        title: form.title.trim(), description: form.description.trim(),
        impactHours: Number(form.impactHours) || 0,
        impactAmount: Number(form.impactAmount) || 0,
        impactDays: Number(form.impactDays) || 0,
      });
      setChanges((current) => [change, ...current]); setForm(initialForm);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Não foi possível criar a alteração."); }
    finally { setCreating(false); }
  };

  return <section className="bg-white/90 border border-black/10 clip-corner overflow-hidden">
    <div className="p-5 border-b border-black/10"><p className="font-mono-tech text-[10px] tracking-[.15em] text-[#FF4D00]">SCOPE / CHANGE CONTROL</p><h2 className="font-display font-bold mt-1">Alterações de escopo</h2><p className="text-sm text-slate-500 mt-1">Registre impacto antes de executar. O cliente decide no portal.</p></div>
    <form onSubmit={create} className="p-5 bg-[#fff8f4] border-b border-black/10 grid gap-3 md:grid-cols-2">
      <label className="text-xs font-semibold text-slate-600">Título<input required minLength={3} value={form.title} onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))} placeholder="Ex.: Incluir marcenaria no home office" className="mt-1.5 w-full bg-white border border-black/15 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#FF4D00]/50" /></label>
      <label className="text-xs font-semibold text-slate-600">Impacto no valor (R$)<input min="0" step="0.01" type="number" value={form.impactAmount} onChange={(event) => setForm((current) => ({ ...current, impactAmount: event.target.value }))} className="mt-1.5 w-full bg-white border border-black/15 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#FF4D00]/50" /></label>
      <label className="text-xs font-semibold text-slate-600 md:col-span-2">Descrição e justificativa<textarea required minLength={10} value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} rows={3} placeholder="Explique a mudança, o que está incluído e a consequência de não aprovar." className="mt-1.5 w-full bg-white border border-black/15 px-3 py-2 text-sm resize-none outline-none focus:ring-2 focus:ring-[#FF4D00]/50" /></label>
      <label className="text-xs font-semibold text-slate-600">Impacto em horas<input min="0" step="0.5" type="number" value={form.impactHours} onChange={(event) => setForm((current) => ({ ...current, impactHours: event.target.value }))} className="mt-1.5 w-full bg-white border border-black/15 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#FF4D00]/50" /></label>
      <label className="text-xs font-semibold text-slate-600">Impacto no prazo (dias)<input min="0" step="1" type="number" value={form.impactDays} onChange={(event) => setForm((current) => ({ ...current, impactDays: event.target.value }))} className="mt-1.5 w-full bg-white border border-black/15 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#FF4D00]/50" /></label>
      <button disabled={creating} className="md:col-span-2 w-fit bg-[#0f0f0f] hover:bg-[#FF4D00] disabled:opacity-50 text-white px-4 py-2.5 text-sm font-semibold flex items-center gap-2">{creating ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />}Enviar para decisão do cliente</button>
      {error && <p className="md:col-span-2 text-sm text-red-700 flex gap-2"><AlertTriangle size={15} />{error}</p>}
    </form>
    <div className="divide-y divide-black/10">{loading ? <div className="p-8 flex justify-center"><Loader2 size={20} className="animate-spin text-[#FF4D00]" /></div> : changes.length ? changes.map((change) => { const info = status[change.status]; const Icon = info.Icon; return <article key={change.id} className="p-5"><div className="flex flex-wrap justify-between gap-3"><div><h3 className="font-semibold text-[#0f0f0f]">{change.title}</h3><p className="text-sm text-slate-600 mt-1 whitespace-pre-wrap">{change.description}</p></div><span className={`h-fit border px-2.5 py-1.5 text-xs font-semibold flex gap-1.5 items-center ${info.className}`}><Icon size={13} />{info.label}</span></div><div className="flex flex-wrap gap-2 mt-3 text-xs"><span className="bg-[#f5f3ef] px-2.5 py-1.5">+{change.impactHours}h</span><span className="bg-[#f5f3ef] px-2.5 py-1.5">+{change.impactDays} dia{change.impactDays === 1 ? "" : "s"}</span><span className="bg-[#f5f3ef] px-2.5 py-1.5">+{new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(change.impactAmount)}</span></div>{change.clientFeedback && <p className="mt-3 border-l-2 border-[#FF4D00] pl-3 text-sm text-slate-600"><strong>Cliente:</strong> {change.clientFeedback}</p>}</article>; }) : <p className="p-8 text-center text-sm text-slate-500">Nenhuma alteração de escopo registrada.</p>}</div>
  </section>;
}
