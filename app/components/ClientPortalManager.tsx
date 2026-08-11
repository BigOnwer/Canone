"use client";

import { useEffect, useState } from "react";
import {
  Globe, Copy, Check, RefreshCw, EyeOff, Loader2,
  ExternalLink, AlertCircle, Link2, Shield, Users
} from "lucide-react";

interface ClientToken {
  id: string;
  token: string;
  active: boolean;
  expiresAt?: string | null;
  createdAt: string;
}

interface Props {
  projectId: string;
}

export default function ClientPortalManager({ projectId }: Props) {
  const [token, setToken] = useState<ClientToken | null>(null);
  const [loading, setLoading] = useState(true);
  const [regenerating, setRegenerating] = useState(false);
  const [deactivating, setDeactivating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  const portalUrl = token?.active
    ? `${typeof window !== "undefined" ? window.location.origin : ""}/portal/${token.token}`
    : null;

  useEffect(() => {
    let active = true;
    fetch(`/api/projects/${projectId}/client-token`)
      .then((response) => response.json())
      .then((data) => { if (active) setToken(data); })
      .catch(() => { if (active) setError("Erro ao carregar token"); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [projectId]);

  const copy = async () => {
    if (!portalUrl) return;
    await navigator.clipboard.writeText(portalUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const regenerate = async () => {
    if (!confirm("Gerar um novo link vai invalidar o link atual. O cliente precisará do novo link para acessar. Confirma?")) return;
    setRegenerating(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/client-token`, { method: "POST" });
      const data = await res.json();
      setToken(data);
    } catch { setError("Erro ao gerar link"); }
    finally { setRegenerating(false); }
  };

  const deactivate = async () => {
    if (!confirm("Desativar o portal vai bloquear o acesso do cliente. Confirma?")) return;
    setDeactivating(true);
    try {
      await fetch(`/api/projects/${projectId}/client-token`, { method: "DELETE" });
      setToken(prev => prev ? { ...prev, active: false } : prev);
    } catch { setError("Erro ao desativar portal"); }
    finally { setDeactivating(false); }
  };

  const reactivate = async () => {
    setRegenerating(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/client-token`, { method: "POST" });
      const data = await res.json();
      setToken(data);
    } finally { setRegenerating(false); }
  };
  const setExpiry = async (days: number | null) => {
    const expiresAt = days ? new Date(Date.now() + days * 86_400_000).toISOString() : null;
    const response = await fetch(`/api/projects/${projectId}/client-token`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ expiresAt }) });
    if (!response.ok) { setError("Não foi possível atualizar a validade do link."); return; }
    setToken(await response.json());
  };

  if (loading) return (
    <div className="flex items-center justify-center py-8">
      <Loader2 size={20} className="animate-spin text-violet-400" />
    </div>
  );

  return (
    <div className="space-y-4">
      {error && (
        <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-600 text-sm px-4 py-3 rounded-xl">
          <AlertCircle size={14} /> {error}
        </div>
      )}

      {/* Status card */}
      <div className={`rounded-2xl border-2 p-4 sm:p-5 ${token?.active ? "border-green-200 bg-green-50" : "border-slate-200 bg-slate-50"}`}>
        <div className="mb-3 flex flex-col items-start justify-between gap-2 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <div className={`w-2.5 h-2.5 rounded-full ${token?.active ? "bg-green-500 animate-pulse" : "bg-slate-400"}`} />
            <span className={`text-sm font-bold ${token?.active ? "text-green-700" : "text-slate-600"}`}>
              {token?.active ? "Portal ativo" : "Portal desativado"}
            </span>
          </div>
          {token?.active ? (
            <a href={portalUrl!} target="_blank" rel="noreferrer"
              className="flex items-center gap-1.5 text-xs text-green-700 font-semibold hover:underline">
              <ExternalLink size={12} /> Ver como cliente
            </a>
          ) : null}
        </div>

        {token?.active && portalUrl ? (
          <>
            <div className="mb-3 flex items-center gap-2 rounded-xl border border-green-200 bg-white px-3 py-2.5">
              <Link2 size={13} className="text-violet-400 flex-shrink-0" />
              <p className="text-xs text-slate-600 flex-1 truncate font-mono">{portalUrl}</p>
              <button onClick={copy} aria-label="Copiar link do portal"
                className={`flex min-h-9 flex-shrink-0 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold transition-all ${copied ? "bg-green-100 text-green-700" : "bg-violet-100 text-violet-700 hover:bg-violet-200"}`}>
                {copied ? <><Check size={13} /> <span className="hidden sm:inline">Copiado!</span></> : <><Copy size={13} /> <span className="hidden sm:inline">Copiar</span></>}
              </button>
            </div>
            <p className="text-xs text-green-600">
              Compartilhe este link diretamente com o cliente. Ele não precisa criar conta para acessar.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs"><span className="w-full text-slate-500 sm:w-auto">Validade: {token.expiresAt ? new Date(token.expiresAt).toLocaleDateString("pt-BR") : "sem expiração"}</span><button onClick={() => void setExpiry(7)} className="min-h-9 rounded-lg border border-green-200 px-3 hover:bg-green-100">7 dias</button><button onClick={() => void setExpiry(30)} className="min-h-9 rounded-lg border border-green-200 px-3 hover:bg-green-100">30 dias</button><button onClick={() => void setExpiry(null)} className="min-h-9 rounded-lg border border-green-200 px-3 hover:bg-green-100">Sem expiração</button></div>
          </>
        ) : (
          <p className="text-sm text-slate-500">
            O cliente não consegue acessar o portal enquanto ele estiver desativado.
          </p>
        )}
      </div>

      {/* Info boxes */}
      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { icon: Users, title: "Sem cadastro", desc: "Cliente acessa via link único, sem precisar criar conta" },
          { icon: Shield, title: "Link privado", desc: "Apenas quem tem o link pode visualizar o projeto" },
          { icon: Globe, title: "Tempo real", desc: "Atualizações de etapas aparecem imediatamente" },
        ].map(item => (
          <div key={item.title} className="bg-violet-50 rounded-xl p-3 border border-violet-100">
            <item.icon size={14} className="text-violet-500 mb-1.5" />
            <p className="text-xs font-semibold text-violet-900">{item.title}</p>
            <p className="text-xs text-violet-600 mt-0.5 leading-snug">{item.desc}</p>
          </div>
        ))}
      </div>

      {/* Actions */}
      <div className="grid gap-2 sm:flex">
        {token?.active ? (
          <>
            <button onClick={copy}
              className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 text-sm font-semibold text-white transition-all hover:bg-violet-700">
              {copied ? <><Check size={14} /> Copiado!</> : <><Copy size={14} /> Copiar link</>}
            </button>
            <button onClick={regenerate} disabled={regenerating}
              className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-violet-200 px-4 text-sm font-semibold text-violet-600 transition-all hover:bg-violet-50 disabled:opacity-50">
              {regenerating ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
              Novo link
            </button>
            <button onClick={deactivate} disabled={deactivating}
              className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-red-200 px-4 text-sm font-semibold text-red-500 transition-all hover:bg-red-50 disabled:opacity-50">
              {deactivating ? <Loader2 size={14} className="animate-spin" /> : <EyeOff size={14} />}
              Desativar
            </button>
          </>
        ) : (
          <button onClick={reactivate} disabled={regenerating}
            className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold rounded-xl disabled:opacity-50 transition-all">
            {regenerating ? <Loader2 size={14} className="animate-spin" /> : <Globe size={14} />}
            Ativar portal do cliente
          </button>
        )}
      </div>
    </div>
  );
}
