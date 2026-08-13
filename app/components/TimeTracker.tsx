"use client";

import { useEffect, useState } from "react";
import { Clock3, Loader2, Play, Square, X } from "lucide-react";
import { api, type Project, type Stage } from "@/app/lib/api-client";

function formatDuration(milliseconds: number) {
  const totalSeconds = Math.floor(milliseconds / 1000);
  const hours = Math.floor(totalSeconds / 3600).toString().padStart(2, "0");
  const minutes = Math.floor((totalSeconds % 3600) / 60).toString().padStart(2, "0");
  const seconds = (totalSeconds % 60).toString().padStart(2, "0");
  return `${hours}:${minutes}:${seconds}`;
}

interface TimeTrackerProps {
  hidden?: boolean;
  paused?: boolean;
}

export default function TimeTracker({ hidden = false, paused = false }: TimeTrackerProps) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [stages, setStages] = useState<Stage[]>([]);
  const [projectId, setProjectId] = useState("");
  const [stageId, setStageId] = useState("");
  const [description, setDescription] = useState("");
  const [billable, setBillable] = useState(true);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const [pauseStartedAt, setPauseStartedAt] = useState<number | null>(null);
  const [pausedDuration, setPausedDuration] = useState(0);
  const [loadingProjects, setLoadingProjects] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    let active = true;
    api.projects.list({ status: "" }).then((items) => active && setProjects(items)).catch(() => active && setError("Não foi possível carregar os projetos.")).finally(() => active && setLoadingProjects(false));
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!projectId) return;
    let active = true;
    api.projects.get(projectId).then((project) => {
      if (!active) return;
      setStages(project.stages ?? []);
      setStageId("");
    }).catch(() => active && setError("Não foi possível carregar as etapas."));
    return () => { active = false; };
  }, [projectId]);

  useEffect(() => {
    if (!startedAt || paused) return;
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, [paused, startedAt]);

  useEffect(() => {
    if (!startedAt) return;

    const synchronization = window.setTimeout(() => {
      if (paused && pauseStartedAt === null) {
        const pausedAt = Date.now();
        setNow(pausedAt);
        setPauseStartedAt(pausedAt);
        return;
      }

      if (!paused && pauseStartedAt !== null) {
        const resumedAt = Date.now();
        setPausedDuration((duration) => duration + resumedAt - pauseStartedAt);
        setPauseStartedAt(null);
        setNow(resumedAt);
      }
    }, 0);

    return () => window.clearTimeout(synchronization);
  }, [pauseStartedAt, paused, startedAt]);

  const start = () => {
    if (!projectId) { setError("Selecione um projeto antes de iniciar."); return; }
    const timestamp = Date.now();
    setError("");
    setPausedDuration(0);
    setPauseStartedAt(null);
    setNow(timestamp);
    setStartedAt(timestamp);
  };

  const stop = async () => {
    if (!startedAt || !projectId) return;
    const timestamp = Date.now();
    const currentPause = pauseStartedAt ? timestamp - pauseStartedAt : 0;
    const trackedMilliseconds = timestamp - startedAt - pausedDuration - currentPause;
    const hours = Number(Math.max(trackedMilliseconds / 3_600_000, 0.01).toFixed(2));
    setSaving(true); setError("");
    try {
      await api.timeEntries.create({
        projectId, stageId: stageId || null, date: new Date().toISOString(), hours,
        description: description.trim() || "Atividade registrada pelo cronômetro", billable, category: "Cronômetro",
      });
      setStartedAt(null);
      setPauseStartedAt(null);
      setPausedDuration(0);
      setDescription("");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Não foi possível lançar as horas."); }
    finally { setSaving(false); }
  };

  const elapsed = startedAt
    ? (pauseStartedAt ?? now) - startedAt - pausedDuration
    : 0;
  if (hidden) return null;

  return <>
    <button
      onClick={() => setMobileOpen((current) => !current)}
      aria-expanded={mobileOpen}
      aria-label={mobileOpen ? "Fechar cronômetro" : "Abrir cronômetro"}
      className="fixed bottom-[5.25rem] right-4 z-40 flex min-h-12 items-center gap-2 rounded-full border border-white/10 bg-[#0f0f0f] px-4 text-white shadow-xl lg:hidden"
    >
      {mobileOpen ? <X size={17} /> : <Clock3 size={17} className="text-[#ff8a57]" />}
      <span className="font-mono-tech text-[10px] tracking-[.12em]">{startedAt ? formatDuration(elapsed) : "HORAS"}</span>
      {startedAt && <span className="h-2 w-2 animate-pulse rounded-full bg-[#FF4D00]" />}
    </button>

    <aside className={`fixed bottom-[5.25rem] right-4 z-40 max-h-[calc(100dvh-11rem)] w-[min(23rem,calc(100vw-2rem))] overflow-y-auto border border-white/10 bg-[#0f0f0f] text-white shadow-2xl clip-corner lg:bottom-4 lg:block lg:max-h-none ${mobileOpen ? "block" : "hidden"}`}>
    <div className="p-4"><div className="flex items-center justify-between"><div className="flex items-center gap-2"><Clock3 size={16} className="text-[#FF4D00]" /><span className="font-mono-tech text-[10px] tracking-[.16em] text-white/60">TIME TRACKER</span></div><div className="flex items-center gap-2">{startedAt && <span className="text-[#ff8a57] font-mono-tech text-sm">{formatDuration(elapsed)}</span>}<button onClick={() => setMobileOpen(false)} className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/5 lg:hidden" aria-label="Fechar cronômetro"><X size={16} /></button></div></div>
      {!startedAt && <div className="grid gap-2 mt-3"><select value={projectId} onChange={(event) => { setProjectId(event.target.value); setStages([]); setStageId(""); }} disabled={loadingProjects} className="w-full bg-white/10 border border-white/15 px-3 py-2 text-sm text-white outline-none focus:ring-2 focus:ring-[#FF4D00]/50"><option value="" className="text-black">{loadingProjects ? "Carregando projetos..." : "Selecione o projeto"}</option>{projects.map((project) => <option key={project.id} value={project.id} className="text-black">{project.name}</option>)}</select><select value={stageId} onChange={(event) => setStageId(event.target.value)} disabled={!projectId} className="w-full bg-white/10 border border-white/15 px-3 py-2 text-sm text-white outline-none focus:ring-2 focus:ring-[#FF4D00]/50"><option value="" className="text-black">Sem etapa específica</option>{stages.map((stage) => <option key={stage.id} value={stage.id} className="text-black">{stage.name}</option>)}</select><input value={description} onChange={(event) => setDescription(event.target.value)} placeholder="No que você vai trabalhar?" className="bg-white/10 border border-white/15 px-3 py-2 text-sm text-white placeholder:text-white/40 outline-none focus:ring-2 focus:ring-[#FF4D00]/50" /><label className="text-xs text-white/65 flex items-center gap-2"><input type="checkbox" checked={billable} onChange={(event) => setBillable(event.target.checked)} className="accent-[#FF4D00]" />Hora faturável</label></div>}
      {error && <p className="mt-3 text-xs text-red-200">{error}</p>}
      <button onClick={startedAt ? stop : start} disabled={saving || loadingProjects} className="mt-3 w-full py-2.5 bg-[#FF4D00] hover:bg-[#d93f00] disabled:opacity-50 text-sm font-bold flex justify-center items-center gap-2">{saving ? <><Loader2 size={15} className="animate-spin" />Lançando horas...</> : startedAt ? <><Square size={15} />Parar e lançar</> : <><Play size={15} />Iniciar cronômetro</>}</button>
    </div>
    </aside>
  </>;
}
