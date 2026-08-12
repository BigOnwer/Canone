"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api, type TeamCapacity } from "../lib/api-client";
import { AlertTriangle, CalendarPlus, Gauge, Loader2, RefreshCw, Trash2, UsersRound, X } from "lucide-react";

const status = {
  overbooked: { label: "Sobrecarregado", color: "bg-red-500", text: "text-red-700", surface: "bg-red-50 border-red-200" },
  high: { label: "Alta ocupação", color: "bg-amber-500", text: "text-amber-700", surface: "bg-amber-50 border-amber-200" },
  normal: { label: "No ritmo", color: "bg-emerald-500", text: "text-emerald-700", surface: "bg-emerald-50 border-emerald-200" },
  low: { label: "Disponível", color: "bg-sky-500", text: "text-sky-700", surface: "bg-sky-50 border-sky-200" },
};

function initials(name: string) { return name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase(); }
function dateInputValue(value: string) { return value.slice(0, 10); }
function formattedWeek(value: string) { return new Date(`${dateInputValue(value)}T12:00:00`).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }); }

export default function Capacity() {
  const [weeks, setWeeks] = useState(1);
  const [data, setData] = useState<TeamCapacity | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [planningOpen, setPlanningOpen] = useState(false);
  const [memberId, setMemberId] = useState("");
  const [projectId, setProjectId] = useState("");
  const [stageId, setStageId] = useState("");
  const [weekStart, setWeekStart] = useState("");
  const [plannedHours, setPlannedHours] = useState("8");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const load = useCallback(() => {
    setLoading(true); setError("");
    return api.team.capacity(weeks)
      .then(setData)
      .catch((reason) => setError(reason.message ?? "Não foi possível carregar a capacidade."))
      .finally(() => setLoading(false));
  }, [weeks]);

  useEffect(() => {
    let active = true;
    api.team.capacity(weeks)
      .then((response) => { if (active) setData(response); })
      .catch((reason) => { if (active) setError(reason.message ?? "Não foi possível carregar a capacidade."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [weeks]);

  const selectedProject = useMemo(() => data?.projects.find((project) => project.id === projectId), [data?.projects, projectId]);
  const openPlanner = () => {
    setMemberId(data?.members[0]?.userId ?? "");
    setProjectId(data?.projects[0]?.id ?? "");
    setStageId(data?.projects[0]?.stages[0]?.id ?? "");
    setWeekStart(data?.weekStarts[0] ? dateInputValue(data.weekStarts[0]) : "");
    setPlannedHours("8"); setFormError(""); setPlanningOpen(true);
  };
  const changeProject = (value: string) => {
    setProjectId(value);
    setStageId(data?.projects.find((project) => project.id === value)?.stages[0]?.id ?? "");
  };
  const saveAllocation = async () => {
    if (!memberId || !stageId || !weekStart || !Number(plannedHours)) { setFormError("Informe colaborador, etapa, semana e horas planejadas."); return; }
    setSaving(true); setFormError("");
    try {
      await api.team.saveAllocation({ userId: memberId, stageId, weekStart, plannedHours: Number(plannedHours) });
      setPlanningOpen(false);
      await load();
    } catch (reason) { setFormError(reason instanceof Error ? reason.message : "Não foi possível salvar a alocação."); }
    finally { setSaving(false); }
  };
  const removeAllocation = async (id: string) => {
    if (!confirm("Remover esta alocação planejada?")) return;
    try { await api.team.deleteAllocation(id); await load(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Não foi possível remover a alocação."); }
  };

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div><p className="font-mono-tech text-[10px] tracking-[.18em] text-[#FF4D00]">TEAM LOAD / PLANNING</p><h1 className="font-display text-3xl font-bold text-[#0f0f0f] mt-1">Capacidade da equipe</h1><p className="text-sm text-slate-500 mt-1">Antecipe a carga por etapa antes que ela se transforme em gargalo.</p></div>
        <div className="flex flex-wrap gap-2 items-center"><div className="flex bg-white border border-black/10 p-1">{[1, 4].map((value) => <button key={value} onClick={() => setWeeks(value)} className={`px-3 py-2 text-xs font-semibold ${weeks === value ? "bg-[#0f0f0f] text-white" : "text-slate-500 hover:bg-[#f5f3ef]"}`}>{value} {value === 1 ? "semana" : "semanas"}</button>)}</div><button onClick={openPlanner} disabled={!data?.members.length || !data.projects.some((project) => project.stages.length)} className="inline-flex items-center gap-2 bg-[#FF4D00] text-white px-3 py-2.5 text-xs font-bold disabled:opacity-50"><CalendarPlus size={15} />Planejar carga</button><button onClick={() => void load()} title="Atualizar" className="p-2.5 border border-black/10 bg-white hover:bg-[#f5f3ef]"><RefreshCw size={15} className={loading ? "animate-spin" : ""} /></button></div>
      </div>

      {error && <div className="flex items-center gap-2 border border-red-200 bg-red-50 p-4 text-sm text-red-700"><AlertTriangle size={16} />{error}</div>}
      {loading && !data ? <div className="h-80 flex justify-center items-center"><Loader2 size={28} className="animate-spin text-[#FF4D00]" /></div> : data && <>
        <div className="grid sm:grid-cols-3 gap-4">
          <div className="bg-[#0f0f0f] text-white p-5 clip-corner"><Gauge size={18} className="text-[#FF4D00] mb-5" /><p className="font-mono-tech text-[10px] text-white/50 tracking-[.13em] uppercase">Previsão média</p><p className="font-display text-4xl font-bold mt-1">{data.teamAverageUtilization}%</p></div>
          <div className="bg-white/90 border border-black/10 p-5 clip-corner"><UsersRound size={18} className="text-[#FF4D00] mb-5" /><p className="font-mono-tech text-[10px] text-slate-400 tracking-[.13em] uppercase">Equipe ativa</p><p className="font-display text-4xl font-bold mt-1">{data.members.length}</p></div>
          <div className="bg-white/90 border border-black/10 p-5 clip-corner"><AlertTriangle size={18} className="text-[#FF4D00] mb-5" /><p className="font-mono-tech text-[10px] text-slate-400 tracking-[.13em] uppercase">Atenção necessária</p><p className="font-display text-4xl font-bold mt-1">{data.members.filter((member) => member.status === "overbooked" || member.status === "high").length}</p></div>
        </div>

        <div className="bg-white/90 border border-black/10 clip-corner overflow-hidden">
          <div className="p-5 border-b border-black/10 flex items-center justify-between"><div><h2 className="font-display font-bold">Carga prevista por pessoa</h2><p className="text-xs text-slate-400 mt-1">A previsão usa o maior valor entre a carga planejada e a já registrada em cada semana.</p></div><span className="font-mono-tech text-[10px] text-slate-400 uppercase tracking-wider">a partir de {formattedWeek(data.weekStart)}</span></div>
          <div className="divide-y divide-black/10">{data.members.map((member) => { const state = status[member.status]; const width = Math.min(member.forecastUtilizationPct, 100); const memberAllocations = data.allocations.filter((allocation) => allocation.userId === member.userId); return <div key={member.userId} className="p-5 grid gap-4 md:grid-cols-[1.1fr_2fr_auto] md:items-start"><div className="flex items-center gap-3"><div className="w-10 h-10 bg-[#0f0f0f] text-white flex items-center justify-center font-mono-tech text-xs">{initials(member.name)}</div><div><p className="font-semibold text-sm">{member.name}</p><p className="text-xs text-slate-400">{member.role}</p></div></div><div><div className="flex justify-between text-xs mb-2"><span className="text-slate-500">{member.forecastHours}h previstas de {member.capacityForPeriod}h</span><span className="font-bold text-[#0f0f0f]">{member.forecastUtilizationPct}%</span></div><div className="h-2 bg-black/8 overflow-hidden"><div className={`h-full ${state.color} transition-all`} style={{ width: `${width}%` }} /></div><p className="text-[11px] text-slate-400 mt-1">{member.plannedHours}h planejadas · {member.hoursUsed}h registradas · {member.billableHours}h faturáveis</p>{memberAllocations.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{memberAllocations.map((allocation) => <span key={allocation.id} className="inline-flex items-center gap-1 border border-black/10 bg-[#f5f3ef] px-2 py-1 text-[11px] text-slate-600">{formattedWeek(allocation.weekStart)} · {allocation.projectName} / {allocation.stageName} · {allocation.plannedHours}h<button onClick={() => void removeAllocation(allocation.id)} className="text-slate-400 hover:text-red-600" title="Remover alocação"><Trash2 size={12} /></button></span>)}</div>}</div><span className={`text-xs font-semibold border px-2.5 py-1.5 w-fit ${state.surface} ${state.text}`}>{state.label}</span></div>; })}</div>
        </div>
      </>}

      {planningOpen && <div className="fixed inset-0 z-50 bg-black/45 p-4 flex items-center justify-center"><section role="dialog" aria-modal="true" aria-labelledby="allocation-title" className="w-full max-w-lg bg-white shadow-2xl border border-black/10"><div className="flex items-center justify-between p-5 border-b border-black/10"><div><p className="font-mono-tech text-[10px] tracking-[.14em] text-[#FF4D00]">PLANEJAMENTO</p><h2 id="allocation-title" className="font-display text-xl font-bold">Alocar carga futura</h2></div><button onClick={() => setPlanningOpen(false)} className="p-2 hover:bg-[#f5f3ef]" aria-label="Fechar"><X size={18} /></button></div><div className="p-5 grid gap-4"><label className="text-sm font-semibold text-slate-700">Colaborador<select value={memberId} onChange={(event) => setMemberId(event.target.value)} className="mt-1.5 w-full border border-black/15 p-2.5 text-sm bg-white">{data?.members.map((member) => <option key={member.userId} value={member.userId}>{member.name} · {member.weeklyCapacityHours}h/sem</option>)}</select></label><label className="text-sm font-semibold text-slate-700">Projeto<select value={projectId} onChange={(event) => changeProject(event.target.value)} className="mt-1.5 w-full border border-black/15 p-2.5 text-sm bg-white">{data?.projects.filter((project) => project.stages.length).map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select></label><label className="text-sm font-semibold text-slate-700">Etapa<select value={stageId} onChange={(event) => setStageId(event.target.value)} className="mt-1.5 w-full border border-black/15 p-2.5 text-sm bg-white">{selectedProject?.stages.map((stage) => <option key={stage.id} value={stage.id}>{stage.name}</option>)}</select></label><div className="grid grid-cols-2 gap-3"><label className="text-sm font-semibold text-slate-700">Semana<input type="date" value={weekStart} min={data?.weekStart ? dateInputValue(data.weekStart) : undefined} onChange={(event) => setWeekStart(event.target.value)} className="mt-1.5 w-full border border-black/15 p-2.5 text-sm" /></label><label className="text-sm font-semibold text-slate-700">Horas previstas<input type="number" min="0.25" max="168" step="0.25" value={plannedHours} onChange={(event) => setPlannedHours(event.target.value)} className="mt-1.5 w-full border border-black/15 p-2.5 text-sm" /></label></div><p className="text-xs text-slate-400">Salvar novamente para a mesma pessoa, etapa e semana atualiza a carga em vez de duplicá-la.</p>{formError && <p className="text-sm text-red-700">{formError}</p>}<div className="flex justify-end gap-2 mt-1"><button onClick={() => setPlanningOpen(false)} className="px-4 py-2.5 text-sm font-semibold border border-black/15">Cancelar</button><button onClick={() => void saveAllocation()} disabled={saving} className="px-4 py-2.5 text-sm font-bold bg-[#FF4D00] text-white disabled:opacity-50">{saving ? "Salvando…" : "Salvar alocação"}</button></div></div></section></div>}
    </div>
  );
}
