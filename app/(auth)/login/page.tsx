"use client";

import { Suspense, useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Building2, Eye, EyeOff, Loader2, AlertCircle, CheckCircle2 } from "lucide-react";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [form, setForm] = useState({ email: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const accountNotice =
    searchParams.get("senha") === "alterada"
      ? "Senha atualizada. Entre novamente para continuar."
      : searchParams.get("senha") === "redefinida"
        ? "Senha redefinida com sucesso. Entre com a nova senha."
        : searchParams.get("email") === "alterado"
          ? "Email alterado com sucesso. Entre usando o novo endereço."
          : "";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const result = await signIn("credentials", {
        email: form.email,
        password: form.password,
        redirect: false,
      });

      if (result?.error) {
        setError("Email ou senha inválidos. Verifique suas credenciais.");
      } else {
        const next = searchParams.get("next");
        router.push(next?.startsWith("/") ? next : "/dashboard");
        router.refresh();
      }
    } catch {
      setError("Ocorreu um erro. Tente novamente.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md">
      {/* Card */}
      <div className="bg-white rounded-3xl shadow-xl shadow-violet-100 border border-violet-100 p-8">
        {/* Logo */}
        <div className="flex flex-col items-center mb-8">
          <div className="w-12 h-12 rounded-2xl bg-violet-600 flex items-center justify-center mb-3 shadow-md shadow-violet-200">
            <Building2 size={22} className="text-white" />
          </div>
          <h1 className="text-2xl font-bold text-violet-900">Canonê</h1>
          <p className="text-slate-400 text-sm mt-1">Entre na sua conta</p>
        </div>

        {accountNotice && (
          <div role="status" className="mb-5 flex items-center gap-2 border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
            <CheckCircle2 size={15} className="flex-shrink-0" />
            <span>{accountNotice}</span>
          </div>
        )}

        {/* Error */}
        {error && (
          <div role="alert" className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-600 text-sm px-4 py-3 rounded-xl mb-5">
            <AlertCircle size={15} className="flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">
              Email
            </label>
            <input
              type="email"
              value={form.email}
              onChange={e => setForm(p => ({ ...p, email: e.target.value }))}
              placeholder="seu@email.com"
              required
              autoComplete="email"
              className="w-full border border-violet-200 rounded-xl px-4 py-3 text-sm text-slate-700 placeholder-slate-300 focus:outline-none focus:ring-2 focus:ring-violet-400 focus:border-transparent transition-all"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-sm font-semibold text-slate-700">
                Senha
              </label>
              <Link
                href="/esqueci-senha"
                className="text-xs text-violet-500 hover:text-violet-700 font-medium transition-colors"
              >
                Esqueci a senha
              </Link>
            </div>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                value={form.password}
                onChange={e => setForm(p => ({ ...p, password: e.target.value }))}
                placeholder="Mínimo 6 caracteres"
                required
                autoComplete="current-password"
                className="w-full border border-violet-200 rounded-xl px-4 py-3 pr-11 text-sm text-slate-700 placeholder-slate-300 focus:outline-none focus:ring-2 focus:ring-violet-400 focus:border-transparent transition-all"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-violet-500 transition-colors"
              >
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-violet-600 hover:bg-violet-700 disabled:bg-violet-400 text-white font-semibold py-3 rounded-xl transition-all shadow-sm shadow-violet-200 flex items-center justify-center gap-2 mt-2"
          >
            {loading ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                Entrando...
              </>
            ) : (
              "Entrar"
            )}
          </button>
        </form>

        <p className="text-center text-sm text-slate-500 mt-6">
          Não tem conta?{" "}
          <Link href="/cadastro" className="text-violet-600 font-semibold hover:text-violet-800 transition-colors">
            Criar conta grátis
          </Link>
        </p>
      </div>

    </div>
  );
}

export default function LoginPage() {
  return <Suspense fallback={<div className="auth-root min-h-screen bg-[#f5f3ef] blueprint-grid-fine" />}><LoginForm /></Suspense>;
}
