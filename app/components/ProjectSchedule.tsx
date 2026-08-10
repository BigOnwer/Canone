"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, CalendarDays, Check, Loader2 } from "lucide-react";
import type { Stage } from "@/app/lib/api-client";

type Props = {
  stages: Stage[];
  onSaveDates: (stageId: string, startDate: string, endDate: string) => Promise<void>;
  onSaveDependencies: (stageId: string, dependsOnIds: string[]) => Promise<void>;
};

const dayMs = 86_400_000;

function toDateInput(value?: string) {
  return value ? value.slice(0, 10) : "";
}

function toTimestamp(value: string) {
  return new Date(`${value}T12:00:00`).getTime();
}

function addDays(value: Date, days: number) {
  return new Date(value.getTime() + days * dayMs);
}

function StageScheduleRow({ stage, allStages, rangeStart, rangeDays, todayTimestamp, onSaveDates, onSaveDependencies }: {
  stage: Stage;
  allStages: Stage[];
  rangeStart: Date;
  rangeDays: number;
  todayTimestamp: number;
  onSaveDates: Props["onSaveDates"];
  onSaveDependencies: Props["onSaveDependencies"];
}) {
  const [startDate, setStartDate] = useState(toDateInput(stage.startDate));
  const [endDate, setEndDate] = useState(toDateInput(stage.endDate));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [dependsOnIds, setDependsOnIds] = useState(stage.dependsOnIds ?? []);

  const hasDates = Boolean(startDate && endDate);
  const start = hasDates ? toTimestamp(startDate) : 0;
  const end = hasDates ? toTimestamp(endDate) : 0;
  const validRange = hasDates && end >= start;
  const left = validRange ? Math.max(0, ((start - rangeStart.getTime()) / dayMs / rangeDays) * 100) : 0;
  const width = validRange ? Math.min(100 - left, Math.max(5, ((end - start + dayMs) / dayMs / rangeDays) * 100)) : 0;
  const overdue = validRange && end < todayTimestamp && stage.status !== "APROVADO";

  const save = async () => {
    if (!startDate || !endDate) { setError("Informe início e término."); return; }
    if (toTimestamp(endDate) < toTimestamp(startDate)) { setError("O término deve ser posterior ao início."); return; }
    setSaving(true); setError("");
    try { await onSaveDates(stage.id, startDate, endDate); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Não foi possível salvar as datas."); }
    finally { setSaving(false); }
  };
  const saveDependencies = async () => {
    setSaving(true); setError("");
    try { await onSaveDependencies(stage.id, dependsOnIds); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Não foi possível salvar as dependências."); }
    finally { setSaving(false); }
  };

  return <div className="border-b border-black/10 last:border-0 py-4">
    <div className="grid gap-3 lg:grid-cols-[190px_1fr] lg:items-center">
      <div><p className="text-sm font-semibold text-[#0f0f0f]">{stage.name}</p><p className={`text-xs mt-1 ${overdue ? "text-red-600" : "text-slate-500"}`}>{overdue ? "Atrasada — revise o prazo" : stage.status.replaceAll("_", " ").toLowerCase()}</p></div>
      <div>
        <div className="h-7 bg-[#f5f3ef] relative overflow-hidden border border-black/5">
          {validRange ? <div className={`absolute inset-y-1 ${overdue ? "bg-red-500" : "bg-[#FF4D00]"}`} style={{ left: `${left}%`, width: `${width}%` }} /> : <div className="h-full flex items-center px-3 text-xs text-slate-400">Sem datas definidas</div>}
        </div>
        <div className="flex justify-between text-[10px] text-slate-400 mt-1"><span>{rangeStart.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" })}</span><span>{addDays(rangeStart, rangeDays - 1).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" })}</span></div>
      </div>
    </div>
    <div className="mt-3 flex flex-wrap items-end gap-2">
      <label className="text-xs text-slate-500">Início<input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} className="block mt-1 border border-black/15 bg-white px-2 py-1.5 text-sm outline-none focus:ring-2 focus:ring-[#FF4D00]/50" /></label>
      <label className="text-xs text-slate-500">Término<input type="date" value={endDate} min={startDate || undefined} onChange={(event) => setEndDate(event.target.value)} className="block mt-1 border border-black/15 bg-white px-2 py-1.5 text-sm outline-none focus:ring-2 focus:ring-[#FF4D00]/50" /></label>
      <button onClick={save} disabled={saving} className="h-9 px-3 bg-[#0f0f0f] hover:bg-[#FF4D00] disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5"><>{saving ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />}</>Salvar</button>
      <label className="text-xs text-slate-500">Depende de<select multiple value={dependsOnIds} onChange={(event) => setDependsOnIds(Array.from(event.target.selectedOptions, (option) => option.value))} className="block mt-1 border border-black/15 bg-white px-2 py-1.5 text-xs min-w-40">{allStages.filter((candidate) => candidate.id !== stage.id).map((candidate) => <option key={candidate.id} value={candidate.id}>{candidate.name}</option>)}</select></label>
      <button onClick={saveDependencies} disabled={saving} className="h-9 px-3 border border-black/15 hover:border-[#FF4D00] text-xs font-semibold">Salvar dependências</button>
      {error && <span className="text-xs text-red-600">{error}</span>}
    </div>
  </div>;
}

export default function ProjectSchedule({ stages, onSaveDates, onSaveDependencies }: Props) {
  const [todayTimestamp] = useState(() => Date.now());
  const range = useMemo(() => {
    const dated = stages.flatMap((stage) => stage.startDate && stage.endDate ? [toTimestamp(stage.startDate), toTimestamp(stage.endDate)] : []);
    const today = new Date(todayTimestamp); today.setHours(12, 0, 0, 0);
    const start = new Date(dated.length ? Math.min(...dated) : todayTimestamp);
    const end = new Date(dated.length ? Math.max(...dated) : addDays(today, 30).getTime());
    const days = Math.max(7, Math.ceil((end.getTime() - start.getTime()) / dayMs) + 1);
    return { start, days };
  }, [stages, todayTimestamp]);

  const missingDates = stages.filter((stage) => !stage.startDate || !stage.endDate).length;
  const delayed = stages.filter((stage) => stage.endDate && toTimestamp(stage.endDate.slice(0, 10)) < todayTimestamp && stage.status !== "APROVADO").length;

  return <section className="bg-white/90 border border-black/10 clip-corner overflow-hidden">
    <div className="p-5 border-b border-black/10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"><div><p className="font-mono-tech text-[10px] tracking-[.15em] text-[#FF4D00]">SCHEDULE / CONTROL</p><h2 className="font-display font-bold mt-1 flex items-center gap-2"><CalendarDays size={17} className="text-[#FF4D00]" />Cronograma por etapa</h2></div><div className="flex gap-2 text-xs">{missingDates > 0 && <span className="px-2.5 py-1.5 bg-amber-50 text-amber-800 border border-amber-200">{missingDates} sem data</span>}{delayed > 0 && <span className="px-2.5 py-1.5 bg-red-50 text-red-700 border border-red-200 flex items-center gap-1"><AlertTriangle size={12} />{delayed} atrasada{delayed > 1 ? "s" : ""}</span>}</div></div>
    <div className="px-5">{stages.length ? stages.map((stage) => <StageScheduleRow key={stage.id} stage={stage} allStages={stages} rangeStart={range.start} rangeDays={range.days} todayTimestamp={todayTimestamp} onSaveDates={onSaveDates} onSaveDependencies={onSaveDependencies} />) : <p className="py-8 text-sm text-slate-500 text-center">Adicione etapas para montar o cronograma.</p>}</div>
  </section>;
}
