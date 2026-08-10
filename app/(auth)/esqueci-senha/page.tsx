"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, KeyRound, Loader2, Mail } from "lucide-react";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const result = await response.json();
      setMessage(result.message ?? "Se o email estiver cadastrado, você receberá as instruções.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md border border-black/10 bg-white p-7 shadow-xl sm:p-9">
      <div className="mb-7 flex h-12 w-12 items-center justify-center bg-[#FF4D00] text-white clip-corner">
        <KeyRound size={22} />
      </div>
      <p className="font-mono-tech text-[10px] tracking-[.15em] text-[#FF4D00]">RECUPERAÇÃO DE ACESSO</p>
      <h1 className="mt-2 font-display text-2xl font-bold">Esqueceu sua senha?</h1>
      <p className="mt-2 text-sm leading-6 text-black/50">Informe o email da sua conta. Enviaremos um link válido por uma hora.</p>

      {message ? (
        <div className="mt-7">
          <div role="status" className="flex gap-3 border border-green-200 bg-green-50 p-4 text-sm text-green-900">
            <CheckCircle2 size={18} className="mt-0.5 flex-none" />
            <p>{message}</p>
          </div>
          <p className="mt-4 text-xs leading-5 text-black/40">Confira também a caixa de spam. Por segurança, a mensagem é a mesma mesmo quando o email não está cadastrado.</p>
        </div>
      ) : (
        <form onSubmit={submit} className="mt-7">
          <label htmlFor="forgot-email" className="block text-xs font-bold text-black/65">Email</label>
          <div className="relative mt-1.5">
            <Mail size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-black/30" />
            <input id="forgot-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required autoComplete="email" placeholder="voce@email.com" className="settings-input settings-input-icon" />
          </div>
          <button type="submit" disabled={loading} className="settings-primary-button mt-5 w-full justify-center py-3">
            {loading ? <Loader2 size={16} className="animate-spin" /> : <Mail size={16} />}
            Enviar link de recuperação
          </button>
        </form>
      )}

      <Link href="/login" className="mt-7 flex items-center gap-2 text-sm font-semibold text-black/45 hover:text-black">
        <ArrowLeft size={14} /> Voltar para o login
      </Link>
    </div>
  );
}
