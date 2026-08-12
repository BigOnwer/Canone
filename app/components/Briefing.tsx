"use client";

import { useEffect, useMemo, useState } from "react";
import { api, type Briefing as BriefingData, type Project } from "../lib/api-client";
import { CheckCircle2, ClipboardList, Copy, ExternalLink, FileText, Link2, Loader2, UserRound } from "lucide-react";

type ClientToken = { token: string; active: boolean };

const labels: Record<string, string> = {
  pessoas: "Quantas pessoas morarão?", pets: "Pets", lifestyle: "Estilo de vida", rotina: "Rotina",
  estilo: "Estilo preferido", cores: "Paleta de cores", refs: "Referências", ambientes: "Ambientes necessários",
  area: "Área aproximada", prioridades: "Ambientes prioritários", budget_range: "Investimento estimado",
  prazo_projeto: "Prazo para entrega", data_especial: "Data especial", nao_quero: "O que evitar",
  expectativas: "Preferência de comunicação", obs: "Observações adicionais",
};

function displayValue(value: unknown) {
  if (Array.isArray(value)) return value.join(", ");
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) return new Date(`${value}T12:00:00`).toLocaleDateString("pt-BR");
  return String(value ?? "");
}

export default function Briefing() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectId, setProjectId] = useState("");
  const [briefing, setBriefing] = useState<BriefingData | null>(null);
  const [token, setToken] = useState<ClientToken | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadedProjectId, setLoadedProjectId] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    api.projects.list()
      .then((items) => { setProjects(items); setProjectId(items[0]?.id ?? ""); })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!projectId) return;
    let current = true;
    Promise.all([
      api.briefing.get(projectId).catch(() => null),
      fetch(`/api/projects/${projectId}/client-token`).then((res) => res.ok ? res.json() : null).catch(() => null),
    ]).then(([savedBriefing, clientToken]) => {
      if (!current) return;
      setBriefing(savedBriefing?.data ? savedBriefing : null);
      setToken(clientToken);
    }).finally(() => current && setLoadedProjectId(projectId));
    return () => { current = false; };
  }, [projectId]);

  const portalUrl = token?.active && typeof window !== "undefined" ? `${window.location.origin}/portal/${token.token}` : "";
  const fields = useMemo(() => Object.entries(briefing?.data ?? {}).filter(([key]) => !["clientName", "submittedAt"].includes(key)), [briefing]);
  const loadingBriefing = projectId !== loadedProjectId;

  const copyLink = async () => {
    if (!portalUrl) return;
    await navigator.clipboard.writeText(portalUrl);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  if (loading) return <div className="flex h-96 items-center justify-center"><Loader2 className="animate-spin text-[#FF4D00]" size={28} /></div>;

  if (projects.length === 0) return (
    <div className="p-6 text-center py-20">
      <ClipboardList size={40} className="text-black/20 mx-auto mb-4" />
      <p className="text-slate-600">Nenhum projeto cadastrado</p>
    </div>
  );

  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="font-mono-tech text-[10px] tracking-[.18em] text-[#FF4D00]">CLIENT INPUT / SINGLE SOURCE</p>
          <h1 className="font-display text-3xl font-bold text-[#0f0f0f] mt-1">Briefing do projeto</h1>
          <p className="text-slate-500 text-sm mt-1">O cliente preenche no portal; a equipe acompanha aqui, no mesmo registro.</p>
        </div>
        {briefing && <div className="hidden sm:flex items-center gap-2 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-2 clip-tag"><CheckCircle2 size={14} /> Recebido</div>}
      </div>

      <div className="bg-white/90 border border-black/10 p-4 clip-corner">
        <label className="block font-mono-tech text-[10px] uppercase tracking-[.16em] text-slate-500 mb-2">Projeto</label>
        <select value={projectId} onChange={(event) => setProjectId(event.target.value)} className="w-full rounded-none border border-black/15 bg-[#f5f3ef] px-4 py-3 text-sm font-medium text-[#0f0f0f] outline-none focus:border-[#FF4D00]">
          {projects.map((project) => <option key={project.id} value={project.id}>{project.name} — {project.clientName}</option>)}
        </select>
      </div>

      {loadingBriefing ? <div className="h-64 flex items-center justify-center"><Loader2 className="animate-spin text-[#FF4D00]" size={24} /></div> : (
        <>
          <div className="bg-[#0f0f0f] text-[#f5f3ef] p-5 clip-corner">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex gap-3">
                <div className="bg-[#FF4D00] w-9 h-9 flex items-center justify-center clip-tag"><Link2 size={17} /></div>
                <div><h2 className="font-display font-bold">Link do briefing</h2><p className="text-xs text-white/55 mt-1">Envie este portal ao cliente para preencher ou atualizar as informações.</p></div>
              </div>
              <div className="flex gap-2">
                <button onClick={copyLink} className="flex items-center justify-center gap-2 border border-white/20 px-3 py-2 text-xs font-semibold hover:bg-white/10"><Copy size={13} />{copied ? "Copiado" : "Copiar link"}</button>
                {portalUrl && <a href={portalUrl} target="_blank" rel="noreferrer" className="flex items-center justify-center gap-2 bg-[#FF4D00] px-3 py-2 text-xs font-semibold"><ExternalLink size={13} />Abrir portal</a>}
              </div>
            </div>
          </div>

          {briefing && fields.length > 0 ? (
            <div className="bg-white/90 border border-black/10 clip-corner">
              <div className="p-5 border-b border-black/10 flex items-center gap-2"><FileText size={16} className="text-[#FF4D00]" /><h2 className="font-display font-bold">Respostas recebidas</h2></div>
              <dl className="grid sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-black/10">
                <div className="contents">
                  {fields.map(([key, value], index) => <div key={key} className={`p-5 ${index >= 2 ? "sm:border-t border-black/10" : ""}`}><dt className="font-mono-tech text-[10px] tracking-[.1em] uppercase text-slate-400">{labels[key] ?? key.replaceAll("_", " ")}</dt><dd className="mt-2 text-sm text-[#0f0f0f] leading-relaxed whitespace-pre-line">{displayValue(value)}</dd></div>)}
                </div>
              </dl>
            </div>
          ) : (
            <div className="bg-white/90 border border-dashed border-black/20 p-10 text-center clip-corner">
              <UserRound size={28} className="text-[#FF4D00] mx-auto mb-3" />
              <h2 className="font-display font-bold text-[#0f0f0f]">Aguardando briefing do cliente</h2>
              <p className="text-sm text-slate-500 mt-2 max-w-md mx-auto">Copie o link acima e envie ao cliente. Assim que ele finalizar o formulário, as respostas aparecerão aqui.</p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
