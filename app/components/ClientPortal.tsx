"use client";
import { useEffect, useState } from "react";
import { api, type Project } from "../lib/api-client";
import { Globe, Loader2, ChevronDown } from "lucide-react";
import ClientPortalManager from "./ClientPortalManager";

export default function ClientPortal() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [selected, setSelected] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.projects.list().then(ps => {
      setProjects(ps);
      if (ps.length) setSelected(ps[0]);
    }).finally(() => setLoading(false));
  }, []);

  if (loading) return (
    <div className="flex items-center justify-center h-96">
      <Loader2 size={28} className="animate-spin text-violet-400" />
    </div>
  );

  return (
    <div className="mx-auto max-w-4xl p-4 sm:p-6">
      <div className="mb-5 sm:mb-6">
        <p className="font-mono-tech text-[9px] tracking-[0.18em] text-[#FF4D00]">ACESSO EXTERNO</p>
        <h1 className="mt-1 font-display text-2xl font-bold text-violet-900 sm:text-3xl">Portal do Cliente</h1>
        <p className="mt-1 max-w-2xl text-xs leading-5 text-slate-500 sm:text-sm">
          Compartilhe o progresso do projeto com seu cliente via link exclusivo
        </p>
      </div>

      {projects.length === 0 ? (
        <div className="text-center py-20 bg-white rounded-2xl border border-violet-100">
          <Globe size={40} className="text-violet-200 mx-auto mb-4" />
          <p className="text-slate-400">Nenhum projeto cadastrado</p>
          <p className="text-xs text-slate-400 mt-1">Crie um projeto para ativar o portal</p>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Project selector */}
          <div className="rounded-2xl border border-violet-100 bg-white p-4 sm:p-5">
            <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
              Selecionar projeto
            </label>
            <div className="relative">
              <select
                value={selected?.id ?? ""}
                onChange={e => setSelected(projects.find(p => p.id === e.target.value) ?? null)}
                className="min-h-12 w-full appearance-none rounded-xl border border-violet-200 bg-white px-4 pr-10 text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-violet-300"
              >
                {projects.map(p => (
                  <option key={p.id} value={p.id}>{p.name} — {p.clientName}</option>
                ))}
              </select>
              <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            </div>
          </div>

          {/* Portal manager */}
          {selected && (
            <div className="rounded-2xl border border-violet-100 bg-white p-4 sm:p-5">
              <div className="mb-5 flex min-w-0 items-center gap-2">
                <Globe size={16} className="text-violet-500" />
                <h2 className="truncate font-bold text-violet-900">
                  Portal — {selected.name}
                </h2>
              </div>
              <ClientPortalManager projectId={selected.id} />
            </div>
          )}

          {/* How it works */}
          <div className="rounded-2xl border border-violet-100 bg-violet-50 p-4 sm:p-5">
            <h3 className="font-bold text-violet-900 text-sm mb-4">Como funciona</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                { step: "1", text: "Ative o portal para o projeto desejado" },
                { step: "2", text: "Copie o link exclusivo gerado" },
                { step: "3", text: "Envie o link para seu cliente por WhatsApp, e-mail ou onde preferir" },
                { step: "4", text: "O cliente acessa sem precisar criar conta, vê o progresso e pode aprovar etapas" },
              ].map(item => (
                <div key={item.step} className="flex items-start gap-3">
                  <div className="w-6 h-6 rounded-full bg-violet-600 text-white text-xs font-bold flex items-center justify-center flex-shrink-0 mt-0.5">
                    {item.step}
                  </div>
                  <p className="text-sm text-violet-800">{item.text}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
