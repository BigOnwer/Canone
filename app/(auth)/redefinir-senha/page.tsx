"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { signOut } from "next-auth/react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Eye, EyeOff, KeyRound, Loader2, XCircle } from "lucide-react";

function ResetPasswordForm() {
  const token = useSearchParams().get("token") ?? "";
  const [form, setForm] = useState({ password: "", confirm: "" });
  const [visible, setVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    if (form.password !== form.confirm) {
      setError("A confirmação não corresponde à nova senha.");
      return;
    }
    setLoading(true);
    try {
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, newPassword: form.password }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Não foi possível redefinir a senha.");
      setSuccess(true);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Não foi possível redefinir a senha.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md border border-black/10 bg-white p-7 shadow-xl sm:p-9">
      <div className="mb-7 flex h-12 w-12 items-center justify-center bg-[#FF4D00] text-white clip-corner"><KeyRound size={22} /></div>
      <p className="font-mono-tech text-[10px] tracking-[.15em] text-[#FF4D00]">NOVA SENHA</p>
      <h1 className="mt-2 font-display text-2xl font-bold">Redefinir senha</h1>

      {!token ? (
        <div role="alert" className="mt-6 border border-red-200 bg-red-50 p-4 text-sm text-red-800"><p className="font-bold">Link inválido</p><p className="mt-1">Solicite um novo link de recuperação.</p><Link href="/esqueci-senha" className="mt-3 inline-block font-bold underline">Solicitar novo link</Link></div>
      ) : success ? (
        <div className="mt-6">
          <div role="status" className="flex gap-3 border border-green-200 bg-green-50 p-4 text-sm text-green-900"><CheckCircle2 size={18} className="mt-0.5 flex-none" /><p>Sua senha foi redefinida com sucesso.</p></div>
          <button onClick={() => signOut({ callbackUrl: "/login?senha=redefinida" })} className="settings-primary-button mt-5 w-full justify-center py-3">Entrar com a nova senha</button>
        </div>
      ) : (
        <form onSubmit={submit} className="mt-7 space-y-4">
          {error ? <div role="alert" className="flex gap-2 border border-red-200 bg-red-50 p-3 text-sm text-red-800"><XCircle size={16} className="mt-0.5 flex-none" />{error}</div> : null}
          <PasswordField label="Nova senha" value={form.password} visible={visible} onChange={(password) => setForm((current) => ({ ...current, password }))} />
          <PasswordField label="Confirmar nova senha" value={form.confirm} visible={visible} onChange={(confirm) => setForm((current) => ({ ...current, confirm }))} />
          <label className="flex cursor-pointer items-center gap-2 text-xs text-black/45"><input type="checkbox" checked={visible} onChange={(event) => setVisible(event.target.checked)} className="accent-[#FF4D00]" />{visible ? <EyeOff size={14} /> : <Eye size={14} />} Mostrar senha</label>
          <p className="text-xs leading-5 text-black/40">Mínimo de 8 caracteres, uma letra maiúscula e um número.</p>
          <button type="submit" disabled={loading || !form.password || !form.confirm} className="settings-primary-button w-full justify-center py-3">{loading ? <Loader2 size={16} className="animate-spin" /> : <KeyRound size={16} />} Salvar nova senha</button>
        </form>
      )}
    </div>
  );
}

function PasswordField({ label, value, visible, onChange }: { label: string; value: string; visible: boolean; onChange: (value: string) => void }) {
  return <label className="block"><span className="mb-1.5 block text-xs font-bold text-black/65">{label}</span><input type={visible ? "text" : "password"} value={value} onChange={(event) => onChange(event.target.value)} required autoComplete="new-password" className="settings-input" /></label>;
}

export default function ResetPasswordPage() {
  return <Suspense fallback={<div className="h-12 w-12 animate-pulse bg-[#FF4D00]" />}><ResetPasswordForm /></Suspense>;
}
