"use client";

import { Suspense, useState } from "react";
import { signOut } from "next-auth/react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Loader2, MailCheck, XCircle } from "lucide-react";

function VerifyEmailForm() {
  const token = useSearchParams().get("token") ?? "";
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ success: boolean; message: string } | null>(null);

  const confirm = async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/auth/email-change/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const payload = await response.json();
      setResult({ success: response.ok, message: response.ok ? payload.message : payload.error });
    } catch {
      setResult({ success: false, message: "Não foi possível confirmar o email." });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md border border-black/10 bg-white p-7 text-center shadow-xl sm:p-9">
      <div className="mx-auto mb-6 flex h-12 w-12 items-center justify-center bg-[#FF4D00] text-white clip-corner"><MailCheck size={22} /></div>
      <p className="font-mono-tech text-[10px] tracking-[.15em] text-[#FF4D00]">VERIFICAÇÃO DE EMAIL</p>
      <h1 className="mt-2 font-display text-2xl font-bold">Confirmar novo email</h1>
      {!token ? (
        <div role="alert" className="mt-6 flex gap-2 border border-red-200 bg-red-50 p-4 text-left text-sm text-red-800"><XCircle size={17} className="flex-none" />O link informado é inválido.</div>
      ) : result ? (
        <div className="mt-6">
          <div role={result.success ? "status" : "alert"} className={`flex gap-2 border p-4 text-left text-sm ${result.success ? "border-green-200 bg-green-50 text-green-900" : "border-red-200 bg-red-50 text-red-800"}`}>{result.success ? <CheckCircle2 size={17} className="flex-none" /> : <XCircle size={17} className="flex-none" />}{result.message}</div>
          {result.success ? <button onClick={() => signOut({ callbackUrl: "/login?email=alterado" })} className="settings-primary-button mt-5 w-full justify-center py-3">Entrar novamente</button> : null}
        </div>
      ) : (
        <div className="mt-6">
          <p className="text-sm leading-6 text-black/50">Clique abaixo para concluir a troca. Depois, use o novo email para entrar na sua conta.</p>
          <button onClick={() => void confirm()} disabled={loading} className="settings-primary-button mt-5 w-full justify-center py-3">{loading ? <Loader2 size={16} className="animate-spin" /> : <MailCheck size={16} />} Confirmar alteração</button>
        </div>
      )}
    </div>
  );
}

export default function VerifyEmailPage() {
  return <Suspense fallback={<div className="h-12 w-12 animate-pulse bg-[#FF4D00]" />}><VerifyEmailForm /></Suspense>;
}
