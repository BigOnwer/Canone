"use client";

import { useEffect, useState } from "react";
import { signOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Building2, Check, Clock3, Loader2, LogOut, Mail, ShieldCheck, X } from "lucide-react";

interface StudioInvitation {
  id: string;
  role: "ADMIN" | "ARQUITETO" | "DESIGNER" | "ESTAGIARIO";
  expiresAt: string;
  studio: { id: string; name: string; logoUrl: string | null; plan: string };
  invitedBy: { name: string | null; email: string };
}

const ROLE_LABELS = {
  ADMIN: "Administrador",
  ARQUITETO: "Arquiteto",
  DESIGNER: "Designer",
  ESTAGIARIO: "Estagiário",
} as const;

export default function StudioInvitationsGate({ userName, userEmail }: { userName?: string | null; userEmail: string }) {
  const router = useRouter();
  const [invitations, setInvitations] = useState<StudioInvitation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [processingId, setProcessingId] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/studio/invitations")
      .then(async (response) => {
        const data = await response.json() as StudioInvitation[] | { error?: string };
        if (!response.ok) throw new Error("error" in data ? data.error : "Não foi possível carregar os convites.");
        setInvitations(data as StudioInvitation[]);
      })
      .catch((requestError: unknown) => setError(requestError instanceof Error ? requestError.message : "Não foi possível carregar os convites."))
      .finally(() => setLoading(false));
  }, []);

  const decide = async (invitationId: string, action: "accept" | "decline") => {
    setProcessingId(invitationId);
    setError("");
    try {
      const response = await fetch("/api/studio/invitations", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ invitationId, action }),
      });
      const data = await response.json() as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Não foi possível responder ao convite.");
      if (action === "accept") {
        router.refresh();
        return;
      }
      setInvitations((current) => current.filter((invitation) => invitation.id !== invitationId));
    } catch (requestError: unknown) {
      setError(requestError instanceof Error ? requestError.message : "Não foi possível responder ao convite.");
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <main className="blueprint-grid-fine min-h-screen bg-[#f5f3ef] p-5 text-[#0f0f0f] md:p-10">
      <div className="mx-auto max-w-4xl">
        <header className="flex items-center justify-between border-b border-black/15 pb-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center bg-[#FF4D00] text-white"><Building2 size={19} /></div>
            <div><p className="font-display text-lg font-bold">Canonê</p><p className="font-mono-tech text-[10px] tracking-[.14em] text-black/45">ACESSO AO ESTÚDIO</p></div>
          </div>
          <button onClick={() => signOut({ callbackUrl: "/login" })} className="flex items-center gap-2 text-sm font-semibold text-black/45 hover:text-[#FF4D00]"><LogOut size={15} /> Sair</button>
        </header>

        <section className="mt-12">
          <p className="font-mono-tech text-[10px] tracking-[.16em] text-[#FF4D00]">OLÁ, {userName?.toUpperCase() ?? "COLABORADOR"}</p>
          <h1 className="mt-2 max-w-2xl font-display text-3xl font-bold leading-tight md:text-4xl">Aceite um convite para acessar o dashboard</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-black/55">Sua conta foi criada como colaborador. Por segurança, projetos e dados do escritório só aparecem depois que você aceita um convite enviado para <strong className="text-black">{userEmail}</strong>.</p>
        </section>

        {error && <div className="mt-6 border-l-4 border-red-500 bg-red-50 p-4 text-sm text-red-700">{error}</div>}

        {loading ? (
          <div className="mt-10 flex items-center gap-3 border border-black/10 bg-white p-6 text-sm text-black/50"><Loader2 className="animate-spin text-[#FF4D00]" size={18} /> Buscando convites…</div>
        ) : invitations.length > 0 ? (
          <div className="mt-8 grid gap-4">
            {invitations.map((invitation) => (
              <article key={invitation.id} className="border border-black/10 bg-white p-6 shadow-[4px_4px_0_#0f0f0f] md:p-7">
                <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
                  <div className="flex gap-4">
                    <div className="flex h-12 w-12 flex-none items-center justify-center border border-[#FF4D00]/25 bg-[#FF4D00]/10 text-[#FF4D00]"><Building2 size={21} /></div>
                    <div>
                      <h2 className="font-display text-xl font-bold">{invitation.studio.name}</h2>
                      <p className="mt-1 text-sm text-black/50">Convidado por {invitation.invitedBy.name ?? invitation.invitedBy.email}</p>
                      <div className="mt-3 flex flex-wrap gap-2 text-xs">
                        <span className="flex items-center gap-1 bg-black/5 px-2.5 py-1.5"><ShieldCheck size={12} className="text-[#FF4D00]" /> {ROLE_LABELS[invitation.role]}</span>
                        <span className="flex items-center gap-1 bg-black/5 px-2.5 py-1.5"><Clock3 size={12} /> Expira em {new Date(invitation.expiresAt).toLocaleDateString("pt-BR")}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-2 md:flex-col">
                    <button disabled={processingId !== null} onClick={() => decide(invitation.id, "accept")} className="flex flex-1 items-center justify-center gap-2 bg-[#FF4D00] px-5 py-3 text-sm font-bold text-white hover:bg-[#d94100] disabled:opacity-50">
                      {processingId === invitation.id ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />} Aceitar convite
                    </button>
                    <button disabled={processingId !== null} onClick={() => decide(invitation.id, "decline")} className="flex flex-1 items-center justify-center gap-2 px-5 py-2 text-xs font-semibold text-black/40 hover:text-red-600 disabled:opacity-50"><X size={13} /> Recusar</button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="mt-8 border border-black/10 bg-white p-8 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center bg-black/5 text-black/35"><Mail size={21} /></div>
            <h2 className="mt-4 font-display text-xl font-bold">Nenhum convite pendente</h2>
            <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-black/50">Peça ao administrador do seu escritório para enviar um convite para <strong>{userEmail}</strong>. Esta página mostrará o convite assim que ele for enviado.</p>
            <button onClick={() => window.location.reload()} className="mt-5 border border-black/15 px-4 py-2.5 text-sm font-semibold hover:border-[#FF4D00] hover:text-[#FF4D00]">Atualizar convites</button>
          </div>
        )}
      </div>
    </main>
  );
}
