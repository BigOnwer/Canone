"use client";
import { useCallback, useEffect, useState } from "react";
import { api, type TimeEntry, type Project } from "../lib/api-client";
import { Plus, ChevronDown, Clock, DollarSign, TrendingUp, TrendingDown, Calendar, Loader2, X, AlertCircle } from "lucide-react";

const categoryColors: Record<string, string> = {
  "Projeto":"bg-violet-100 text-violet-700","Executivo":"bg-blue-100 text-blue-700",
  "Visualização":"bg-purple-100 text-purple-700","Reunião":"bg-amber-100 text-amber-700",
  "Especificação":"bg-teal-100 text-teal-700","Briefing":"bg-green-100 text-green-700",
};

const FMT = (v: number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(v);

function NewEntryModal({ projects, onClose, onCreated }: { projects: Project[]; onClose: () => void; onCreated: (e: TimeEntry) => void }) {
  type EntryForm = {
    projectId: string; stageId: string; date: string; hours: string;
    description: string; billable: boolean; category: string;
  };
  const [form, setForm] = useState<EntryForm>({
    projectId: projects[0]?.id ?? "",
    stageId: "",
    date: new Date().toISOString().slice(0,10),
    hours: "",
    description: "",
    billable: true,
    category: "Projeto",
  });
  const [stages, setStages] = useState<{ id: string; name: string; estimatedHours?: number | null }[]>([]);
  const [loadingStages, setLoadingStages] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const set = <K extends keyof EntryForm>(k: K, v: EntryForm[K]) => setForm(p => ({ ...p, [k]: v }));

  // Carrega as etapas do projeto selecionado para permitir vincular a hora a
  // uma etapa específica — necessário para a comparação previsto vs. realizado.
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      if (!form.projectId) { setStages([]); return; }
      setLoadingStages(true);
      api.stages.list(form.projectId)
        .then(setStages)
        .catch(() => setStages([]))
        .finally(() => setLoadingStages(false));
    });
    return () => cancelAnimationFrame(frame);
  }, [form.projectId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(""); setLoading(true);
    try {
      const entry = await api.timeEntries.create({
        projectId: form.projectId,
        stageId: form.stageId || undefined,
        date: form.date,
        hours: Number(form.hours),
        description: form.description,
        billable: form.billable,
        category: form.category,
      });
      onCreated(entry);
    } catch (err: unknown) { setError(err instanceof Error ? err.message : "Não foi possível salvar as horas."); }
    finally { setLoading(false); }
  };

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white rounded-t-3xl sm:rounded-2xl w-full max-w-md shadow-2xl max-h-[92dvh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-b border-violet-100 flex-shrink-0">
          <h2 className="font-bold text-violet-900">Lançar Horas</h2>
          <button type="button" aria-label="Fechar" onClick={onClose} className="w-11 h-11 -mr-2 flex items-center justify-center rounded-xl hover:bg-violet-50"><X size={19} className="text-slate-400"/></button>
        </div>
        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4 overflow-y-auto overscroll-contain">
          {error && <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-600 text-sm px-3 py-2.5 rounded-xl"><AlertCircle size={14}/>{error}</div>}
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1.5">Projeto *</label>
            <div className="relative">
              <select value={form.projectId} onChange={e=>{set("projectId",e.target.value); set("stageId","");}} required
                className="w-full min-h-12 appearance-none border border-violet-200 rounded-xl px-3 py-2.5 text-base sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-violet-400">
                {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              <ChevronDown size={13} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"/>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1.5">
              Etapa <span className="text-slate-300 font-normal">(opcional, mas recomendado)</span>
            </label>
            <div className="relative">
              <select value={form.stageId} onChange={e=>set("stageId",e.target.value)} disabled={loadingStages}
                className="w-full min-h-12 appearance-none border border-violet-200 rounded-xl px-3 py-2.5 text-base sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-violet-400 disabled:opacity-50">
                <option value="">Sem etapa específica</option>
                {stages.map(s => <option key={s.id} value={s.id}>{s.name}{s.estimatedHours ? ` (${s.estimatedHours}h previstas)` : ""}</option>)}
              </select>
              <ChevronDown size={13} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"/>
            </div>
            <p className="text-xs text-slate-400 mt-1">Vincular à etapa permite comparar horas previstas vs. realizadas</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1.5">Data *</label>
              <input type="date" value={form.date} onChange={e=>set("date",e.target.value)} required
                className="w-full min-h-12 border border-violet-200 rounded-xl px-3 py-2.5 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"/>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1.5">Horas *</label>
              <input type="number" step="0.25" min="0.25" max="24" value={form.hours} onChange={e=>set("hours",e.target.value)} required placeholder="Ex: 2.5"
                className="w-full min-h-12 border border-violet-200 rounded-xl px-3 py-2.5 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"/>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1.5">Categoria</label>
            <div className="relative">
              <select value={form.category} onChange={e=>set("category",e.target.value)}
                className="w-full min-h-12 appearance-none border border-violet-200 rounded-xl px-3 py-2.5 text-base sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-violet-400">
                {Object.keys(categoryColors).map(c => <option key={c} value={c}>{c}</option>)}
              </select>
              <ChevronDown size={13} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"/>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1.5">Descrição *</label>
            <input value={form.description} onChange={e=>set("description",e.target.value)} required placeholder="O que foi feito..."
              className="w-full min-h-12 border border-violet-200 rounded-xl px-3 py-2.5 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"/>
          </div>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={form.billable} onChange={e=>set("billable",e.target.checked)} className="w-4 h-4 accent-violet-600"/>
            <span className="text-sm font-medium text-slate-700">Hora faturável</span>
          </label>
          <div className="flex gap-3 pt-2 sticky bottom-0 bg-white pb-[max(0px,env(safe-area-inset-bottom))]">
            <button type="button" onClick={onClose} className="flex-1 min-h-12 py-2.5 border border-violet-200 rounded-xl text-sm font-semibold text-slate-500 hover:bg-slate-50">Cancelar</button>
            <button type="submit" disabled={loading}
              className="flex-1 min-h-12 py-2.5 bg-violet-600 text-white rounded-xl text-sm font-semibold hover:bg-violet-700 disabled:bg-violet-400 flex items-center justify-center gap-2">
              {loading ? <><Loader2 size={14} className="animate-spin"/>Salvando...</> : "Salvar"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function Hours() {
  const [entries, setEntries] = useState<TimeEntry[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [totalHours, setTotalHours] = useState(0);
  const [billableHours, setBillableHours] = useState(0);
  const [totalCost, setTotalCost] = useState(0);
  const [totalBilled, setTotalBilled] = useState(0);
  const [period, setPeriod] = useState<7 | 30 | 90>(7);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);

  const load = useCallback(() => {
    const from = new Date(Date.now() - period * 86_400_000).toISOString();
    Promise.all([
      api.timeEntries.list({ from }),
      api.projects.list(),
    ]).then(([timeData, projs]) => {
      setEntries(timeData.entries);
      setTotalHours(timeData.totalHours);
      setBillableHours(timeData.billableHours);
      setTotalCost(timeData.totalCost ?? 0);
      setTotalBilled(timeData.totalBilled ?? 0);
      setProjects(projs);
    }).finally(() => setLoading(false));
  }, [period]);

  // Recarrega sempre que o filtro de período muda — antes a tela dizia
  // "últimos 7 dias" sem nunca passar `from` na chamada, então sempre
  // mostrava o histórico inteiro com um rótulo incorreto.
  useEffect(() => {
    const frame = requestAnimationFrame(load);
    return () => cancelAnimationFrame(frame);
  }, [load]);

  const grouped = entries.reduce<Record<string, TimeEntry[]>>((acc, e) => {
    const d = new Date(e.date).toISOString().slice(0,10);
    acc[d] = [...(acc[d]??[]), e];
    return acc;
  }, {});
  const sortedDates = Object.keys(grouped).sort((a,b) => b.localeCompare(a));
  const [calendarReference] = useState(() => new Date());

  const formatDate = (d: string) => {
    const today = calendarReference.toISOString().slice(0,10);
    const yesterdayDate = new Date(calendarReference);
    yesterdayDate.setDate(yesterdayDate.getDate() - 1);
    const yesterday = yesterdayDate.toISOString().slice(0,10);
    if (d === today) return "Hoje";
    if (d === yesterday) return "Ontem";
    return new Date(d+"T12:00:00").toLocaleDateString("pt-BR",{weekday:"long",day:"numeric",month:"short"});
  };

  const margin = totalBilled - totalCost;

  if (loading) return <div className="flex items-center justify-center h-96"><Loader2 size={28} className="animate-spin text-violet-400"/></div>;

  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto">
      {showModal && <NewEntryModal projects={projects} onClose={() => setShowModal(false)} onCreated={() => { setShowModal(false); load(); }}/>}

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-violet-900">Controle de Horas</h1>
          <p className="text-slate-400 text-sm mt-0.5">Horas lançadas nos últimos {period} dias</p>
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <div className="flex bg-violet-50 border border-violet-100 rounded-xl p-1">
            {([7, 30, 90] as const).map(p => (
              <button key={p} onClick={() => setPeriod(p)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${period === p ? "bg-white text-violet-700 shadow-sm" : "text-slate-500"}`}>
                {p}d
              </button>
            ))}
          </div>
          <button onClick={() => setShowModal(true)}
            className="min-h-11 flex-1 sm:flex-none flex items-center justify-center gap-2 bg-violet-600 text-white text-sm font-semibold px-4 py-2.5 rounded-xl hover:bg-violet-700 shadow-sm shadow-violet-200">
            <Plus size={15}/> Lançar horas
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-4">
        {[
          { label: `Total (${period}d)`, value: `${totalHours}h`, icon: Clock, color: "text-violet-600", bg: "bg-violet-50" },
          { label: "Faturáveis", value: `${billableHours}h`, icon: Calendar, color: "text-blue-600", bg: "bg-blue-50" },
          { label: "Custo real (equipe)", value: FMT(totalCost), icon: DollarSign, color: "text-amber-600", bg: "bg-amber-50" },
          { label: "Valor faturável gerado", value: FMT(totalBilled), icon: TrendingUp, color: "text-green-600", bg: "bg-green-50" },
        ].map(s => (
          <div key={s.label} className="bg-white rounded-2xl border border-violet-100 p-3 sm:p-4 min-w-0">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-slate-400 font-medium">{s.label}</span>
              <div className={`w-7 h-7 ${s.bg} rounded-lg flex items-center justify-center`}>
                <s.icon size={13} className={s.color}/>
              </div>
            </div>
            <p className="text-lg sm:text-2xl font-bold text-violet-900 break-words">{s.value}</p>
          </div>
        ))}
      </div>

      {/* Margem do período — diferença entre o que a hora vale pro cliente e
          o que custa internamente. É a métrica que fecha o ciclo entre
          "horas lançadas" e "rentabilidade real". */}
      {(totalCost > 0 || totalBilled > 0) && (
        <div className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 p-4 rounded-2xl mb-6 ${margin >= 0 ? "bg-green-50 border border-green-200" : "bg-red-50 border border-red-200"}`}>
          <div className="flex items-center gap-2">
            {margin >= 0 ? <TrendingUp size={16} className="text-green-600"/> : <TrendingDown size={16} className="text-red-600"/>}
            <span className={`text-sm font-semibold ${margin >= 0 ? "text-green-700" : "text-red-700"}`}>
              Margem de mão de obra no período
            </span>
          </div>
          <span className={`text-lg font-black ${margin >= 0 ? "text-green-700" : "text-red-700"}`}>{FMT(margin)}</span>
        </div>
      )}

      {entries.length === 0 ? (
        <div className="text-center py-20">
          <Clock size={40} className="text-violet-200 mx-auto mb-4"/>
          <p className="text-slate-400 mb-4">Nenhuma hora lançada neste período</p>
          <button onClick={() => setShowModal(true)} className="bg-violet-600 text-white text-sm font-semibold px-5 py-2.5 rounded-xl hover:bg-violet-700">
            Lançar horas
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {sortedDates.map(date => {
            const dayEntries = grouped[date];
            const dayTotal = dayEntries.reduce((s,e) => s+e.hours, 0);
            return (
              <div key={date}>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-semibold text-slate-700 capitalize">{formatDate(date)}</h3>
                  <span className="text-sm font-bold text-violet-600">{dayTotal}h total</span>
                </div>
                <div className="space-y-2">
                  {dayEntries.map(entry => (
                    <div key={entry.id} className="bg-white rounded-xl border border-violet-100 p-4 grid grid-cols-[auto_minmax(0,1fr)] sm:flex sm:items-center gap-3 sm:gap-4 hover:border-violet-200">
                      <div className="w-10 h-10 rounded-full bg-violet-100 flex items-center justify-center text-xs font-bold text-violet-700 flex-shrink-0">
                        {entry.user?.name?.slice(0,2).toUpperCase() ?? "?"}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-slate-700 truncate">{entry.description}</p>
                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                          <span className="text-xs text-violet-500 font-medium">{entry.project?.name}</span>
                          {entry.stage && (
                            <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-violet-50 text-violet-600 border border-violet-100">
                              {entry.stage.name}
                            </span>
                          )}
                          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${categoryColors[entry.category]??"bg-slate-100 text-slate-500"}`}>{entry.category}</span>
                          {!entry.billable && <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-400 font-medium">Não faturável</span>}
                        </div>
                      </div>
                      <div className="text-left sm:text-right flex-shrink-0 col-start-2 sm:col-auto -mt-1 sm:mt-0">
                        <p className="text-lg font-bold text-violet-700">{entry.hours}h</p>
                        {entry.billable && (entry.billableRate ?? 0) > 0 ? (
                          <p className="text-xs text-green-600 font-medium">{FMT(entry.hours * (entry.billableRate ?? 0))}</p>
                        ) : entry.billable ? (
                          <p className="text-xs text-green-500 font-medium">faturável</p>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
