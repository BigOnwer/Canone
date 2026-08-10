"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckSquare, FileSignature, Plus } from "lucide-react";
import type { Stage } from "@/app/lib/api-client";
import PlanUpgradeNotice from "./PlanUpgradeNotice";

interface Props {
  projectId: string;
  stages: Stage[];
  canUseApprovals: boolean;
}

async function fetchOperations(projectId: string, canUseApprovals: boolean) {
  const [tasks, approvals] = await Promise.all([
    fetch(`/api/projects/${projectId}/tasks`).then((response) => response.json()),
    canUseApprovals
      ? fetch(`/api/projects/${projectId}/approvals`).then((response) => response.json())
      : Promise.resolve([]),
  ]);
  return {
    tasks: Array.isArray(tasks) ? tasks : [],
    approvals: Array.isArray(approvals) ? approvals : [],
  };
}

export default function ProjectOperationsPanel({ projectId, stages, canUseApprovals }: Props) {
  const [tasks, setTasks] = useState<{ id: string; title: string; status: string; stage?: { name: string } }[]>([]);
  const [approvals, setApprovals] = useState<{ id: string; title: string; status: string }[]>([]);
  const [title, setTitle] = useState("");
  const [stageId, setStageId] = useState(stages[0]?.id ?? "");
  const [approvalTitle, setApprovalTitle] = useState("");

  const load = useCallback(async () => {
    const next = await fetchOperations(projectId, canUseApprovals);
    setTasks(next.tasks);
    setApprovals(next.approvals);
  }, [canUseApprovals, projectId]);

  useEffect(() => {
    let active = true;
    void fetchOperations(projectId, canUseApprovals).then((next) => {
      if (!active) return;
      setTasks(next.tasks);
      setApprovals(next.approvals);
    });
    return () => { active = false; };
  }, [canUseApprovals, projectId]);

  const addTask = async () => {
    if (!title || !stageId) return;
    await fetch(`/api/projects/${projectId}/tasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, stageId }),
    });
    setTitle("");
    await load();
  };

  const toggle = async (task: { id: string; status: string }) => {
    await fetch(`/api/projects/${projectId}/tasks/${task.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: task.status === "DONE" ? "TODO" : "DONE" }),
    });
    await load();
  };

  const addApproval = async () => {
    if (!approvalTitle || !canUseApprovals) return;
    await fetch(`/api/projects/${projectId}/approvals`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: approvalTitle, stageId: stageId || null }),
    });
    setApprovalTitle("");
    await load();
  };

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <section className="clip-corner border border-black/10 bg-white p-5">
        <h2 className="flex gap-2 font-display font-bold"><CheckSquare size={17} className="text-[#FF4D00]" />Tarefas da etapa</h2>
        <div className="mt-4 flex gap-2">
          <input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Nova tarefa" className="flex-1 border border-black/15 px-2 py-2 text-sm" />
          <select value={stageId} onChange={(event) => setStageId(event.target.value)} className="border border-black/15 text-xs">
            {stages.map((stage) => <option key={stage.id} value={stage.id}>{stage.name}</option>)}
          </select>
          <button onClick={() => void addTask()} className="bg-[#0f0f0f] px-3 text-white" aria-label="Adicionar tarefa"><Plus size={15} /></button>
        </div>
        <div className="mt-4 space-y-2">
          {tasks.map((task) => (
            <label key={task.id} className="flex gap-2 text-sm">
              <input type="checkbox" checked={task.status === "DONE"} onChange={() => void toggle(task)} />
              <span className={task.status === "DONE" ? "text-slate-400 line-through" : ""}>{task.title} <small className="text-slate-400">· {task.stage?.name}</small></span>
            </label>
          ))}
        </div>
      </section>

      {canUseApprovals ? (
        <section className="clip-corner border border-black/10 bg-white p-5">
          <h2 className="flex gap-2 font-display font-bold"><FileSignature size={17} className="text-[#FF4D00]" />Aprovações formais</h2>
          <div className="mt-4 flex gap-2">
            <input value={approvalTitle} onChange={(event) => setApprovalTitle(event.target.value)} placeholder="Documento ou aceite" className="flex-1 border border-black/15 px-2 py-2 text-sm" />
            <button onClick={() => void addApproval()} className="bg-[#0f0f0f] px-3 text-white" aria-label="Adicionar aprovação"><Plus size={15} /></button>
          </div>
          <div className="mt-4 space-y-2">
            {approvals.map((item) => <p key={item.id} className="border-l-2 border-[#FF4D00] pl-2 text-sm">{item.title} <span className="text-xs text-slate-400">· {item.status}</span></p>)}
          </div>
        </section>
      ) : (
        <PlanUpgradeNotice compact title="Aprovações formais são do plano Pro" description="Solicite e registre decisões formais do cliente com histórico do projeto." />
      )}
    </div>
  );
}
