"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Building2, Eye, EyeOff, Loader2, AlertCircle,
  CheckCircle2, User, Mail, Lock, ChevronRight, ChevronLeft
} from "lucide-react";

type Step = 1 | 2;

interface FormData {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
  studioName: string;
  createStudio: boolean;
}

function PasswordStrength({ password }: { password: string }) {
  const checks = [
    { label: "Mínimo 6 caracteres", ok: password.length >= 6 },
    { label: "Letra maiúscula", ok: /[A-Z]/.test(password) },
    { label: "Número", ok: /[0-9]/.test(password) },
  ];
  const score = checks.filter(c => c.ok).length;
  const colors = ["bg-red-400", "bg-amber-400", "bg-violet-400", "bg-green-500"];
  const labels = ["", "Fraca", "Média", "Forte"];

  if (!password) return null;

  return (
    <div className="mt-2 space-y-1.5">
      <div className="flex gap-1">
        {[0, 1, 2].map(i => (
          <div key={i} className={`h-1 flex-1 rounded-full transition-all ${i < score ? colors[score] : "bg-violet-100"}`} />
        ))}
      </div>
      <div className="flex items-center justify-between">
        <div className="flex gap-3">
          {checks.map(c => (
            <span key={c.label} className={`text-xs flex items-center gap-1 ${c.ok ? "text-green-600" : "text-slate-400"}`}>
              <CheckCircle2 size={10} className={c.ok ? "text-green-500" : "text-slate-300"} />
              {c.label}
            </span>
          ))}
        </div>
        {score > 0 && <span className={`text-xs font-semibold ${score === 3 ? "text-green-600" : score === 2 ? "text-violet-500" : "text-amber-500"}`}>{labels[score]}</span>}
      </div>
    </div>
  );
}

function CadastroForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [step, setStep] = useState<Step>(1);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState<FormData>({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
    studioName: "",
    createStudio: false,
  });

  const set = (key: keyof FormData, value: string | boolean) =>
    setForm(p => ({ ...p, [key]: value }));

  const validateStep1 = () => {
    if (!form.name.trim() || form.name.length < 2) {
      setError("Nome deve ter pelo menos 2 caracteres.");
      return false;
    }
    if (!/\S+@\S+\.\S+/.test(form.email)) {
      setError("Email inválido.");
      return false;
    }
    if (form.password.length < 6) {
      setError("Senha deve ter pelo menos 6 caracteres.");
      return false;
    }
    if (form.password !== form.confirmPassword) {
      setError("As senhas não coincidem.");
      return false;
    }
    return true;
  };

  const goToStep2 = () => {
    setError("");
    if (validateStep1()) setStep(2);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (form.createStudio && form.studioName.trim().length < 2) {
      setError("Nome do estúdio deve ter pelo menos 2 caracteres.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          email: form.email,
          password: form.password,
          studioName: form.createStudio ? form.studioName : undefined,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Erro ao criar conta.");
        return;
      }

      // Success → redirect to login with success param
      const next = searchParams.get("next");
      router.push(`/login?cadastro=sucesso${next?.startsWith("/") ? `&next=${encodeURIComponent(next)}` : ""}`);
    } catch {
      setError("Erro de conexão. Tente novamente.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md">
      <div className="bg-white rounded-3xl shadow-xl shadow-violet-100 border border-violet-100 p-8">
        {/* Logo */}
        <div className="flex flex-col items-center mb-6">
          <div className="w-12 h-12 rounded-2xl bg-violet-600 flex items-center justify-center mb-3 shadow-md shadow-violet-200">
            <Building2 size={22} className="text-white" />
          </div>
          <h1 className="text-2xl font-bold text-violet-900">Criar conta</h1>
          <p className="text-slate-400 text-sm mt-1">Comece grátis no Canonê</p>
        </div>

        {/* Step indicator */}
        <div className="flex items-center gap-2 mb-7">
          {[1, 2].map(s => (
            <div key={s} className="flex items-center gap-2 flex-1">
              <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all flex-shrink-0
                ${step === s ? "bg-violet-600 text-white shadow-sm shadow-violet-200" :
                  step > s ? "bg-green-500 text-white" : "bg-violet-100 text-violet-400"}`}>
                {step > s ? <CheckCircle2 size={14} /> : s}
              </div>
              <span className={`text-xs font-medium ${step === s ? "text-violet-700" : "text-slate-400"}`}>
                {s === 1 ? "Seus dados" : "Seu vínculo"}
              </span>
              {s < 2 && <div className={`flex-1 h-px ${step > s ? "bg-green-300" : "bg-violet-100"}`} />}
            </div>
          ))}
        </div>

        {/* Error */}
        {error && (
          <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-600 text-sm px-4 py-3 rounded-xl mb-5">
            <AlertCircle size={15} className="flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Step 1 */}
        {step === 1 && (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">Nome completo</label>
              <div className="relative">
                <User size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={form.name}
                  onChange={e => set("name", e.target.value)}
                  placeholder="Ana Souza"
                  autoComplete="name"
                  className="w-full border border-violet-200 rounded-xl pl-9 pr-4 py-3 text-sm text-slate-700 placeholder-slate-300 focus:outline-none focus:ring-2 focus:ring-violet-400 focus:border-transparent transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">Email</label>
              <div className="relative">
                <Mail size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="email"
                  value={form.email}
                  onChange={e => set("email", e.target.value)}
                  placeholder="seu@email.com"
                  autoComplete="email"
                  className="w-full border border-violet-200 rounded-xl pl-9 pr-4 py-3 text-sm text-slate-700 placeholder-slate-300 focus:outline-none focus:ring-2 focus:ring-violet-400 focus:border-transparent transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">Senha</label>
              <div className="relative">
                <Lock size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type={showPassword ? "text" : "password"}
                  value={form.password}
                  onChange={e => set("password", e.target.value)}
                  placeholder="Mínimo 6 caracteres"
                  autoComplete="new-password"
                  className="w-full border border-violet-200 rounded-xl pl-9 pr-11 py-3 text-sm text-slate-700 placeholder-slate-300 focus:outline-none focus:ring-2 focus:ring-violet-400 focus:border-transparent transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-violet-500 transition-colors"
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
              <PasswordStrength password={form.password} />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">Confirmar senha</label>
              <div className="relative">
                <Lock size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type={showConfirm ? "text" : "password"}
                  value={form.confirmPassword}
                  onChange={e => set("confirmPassword", e.target.value)}
                  placeholder="Repita a senha"
                  autoComplete="new-password"
                  className={`w-full border rounded-xl pl-9 pr-11 py-3 text-sm text-slate-700 placeholder-slate-300 focus:outline-none focus:ring-2 focus:border-transparent transition-all
                    ${form.confirmPassword && form.confirmPassword !== form.password
                      ? "border-red-300 focus:ring-red-300"
                      : "border-violet-200 focus:ring-violet-400"
                    }`}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm(!showConfirm)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-violet-500 transition-colors"
                >
                  {showConfirm ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
              {form.confirmPassword && form.confirmPassword !== form.password && (
                <p className="text-xs text-red-500 mt-1.5">As senhas não coincidem</p>
              )}
            </div>

            <button
              type="button"
              onClick={goToStep2}
              className="w-full bg-violet-600 hover:bg-violet-700 text-white font-semibold py-3 rounded-xl transition-all shadow-sm shadow-violet-200 flex items-center justify-center gap-2 mt-2"
            >
              Próximo passo
              <ChevronRight size={16} />
            </button>
          </div>
        )}

        {/* Step 2 */}
        {step === 2 && (
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="rounded-xl border border-[#FF4D00]/20 bg-[#FF4D00]/5 p-4 text-sm text-slate-600">
              Por padrão, sua conta será criada como colaborador. Depois do login, você poderá aceitar um convite de estúdio.
            </div>

            {/* Create studio toggle */}
            <div
              onClick={() => set("createStudio", !form.createStudio)}
              className={`flex items-start gap-3 p-4 rounded-2xl border-2 cursor-pointer transition-all
                ${form.createStudio ? "border-violet-400 bg-violet-50" : "border-violet-100 bg-white hover:border-violet-200"}`}
            >
              <div className={`w-5 h-5 rounded-full border-2 flex-shrink-0 mt-0.5 flex items-center justify-center transition-all
                ${form.createStudio ? "border-violet-600 bg-violet-600" : "border-slate-300"}`}>
                {form.createStudio && <div className="w-2 h-2 bg-white rounded-full" />}
              </div>
              <div>
                <p className="text-sm font-semibold text-violet-900">Quero criar e administrar um novo estúdio</p>
                <p className="text-xs text-slate-400 mt-0.5">Esta opção cria um estúdio novo e torna você administrador</p>
              </div>
            </div>

            {form.createStudio && (
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">Nome do estúdio / escritório</label>
                <div className="relative">
                  <Building2 size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={form.studioName}
                    onChange={e => set("studioName", e.target.value)}
                    placeholder="Ex: Studio Arquitetura & Design"
                    className="w-full border border-violet-200 rounded-xl pl-9 pr-4 py-3 text-sm text-slate-700 placeholder-slate-300 focus:outline-none focus:ring-2 focus:ring-violet-400 focus:border-transparent transition-all"
                  />
                </div>
                <p className="text-xs text-slate-400 mt-1.5">Pode ser alterado depois nas configurações</p>
              </div>
            )}

            {!form.createStudio && (
              <div className="bg-violet-50 border border-violet-100 rounded-xl p-4 text-sm text-slate-500">
                Sua conta não terá acesso ao dashboard até você aceitar um convite de estúdio.
              </div>
            )}

            {/* Summary */}
            <div className="bg-slate-50 rounded-xl border border-slate-100 p-4 space-y-1.5">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Resumo da conta</p>
              <div className="flex items-center gap-2 text-sm">
                <User size={13} className="text-violet-400" />
                <span className="text-slate-700 font-medium">{form.name}</span>
              </div>
              <div className="flex items-center gap-2 text-sm">
                <Mail size={13} className="text-violet-400" />
                <span className="text-slate-600">{form.email}</span>
              </div>
              {form.createStudio && form.studioName && (
                <div className="flex items-center gap-2 text-sm">
                  <Building2 size={13} className="text-violet-400" />
                  <span className="text-slate-600">{form.studioName}</span>
                </div>
              )}
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => { setStep(1); setError(""); }}
                className="flex items-center gap-1.5 px-5 py-3 border border-violet-200 rounded-xl text-sm font-semibold text-slate-500 hover:bg-violet-50 transition-all"
              >
                <ChevronLeft size={15} />
                Voltar
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex-1 bg-violet-600 hover:bg-violet-700 disabled:bg-violet-400 text-white font-semibold py-3 rounded-xl transition-all shadow-sm shadow-violet-200 flex items-center justify-center gap-2"
              >
                {loading ? (
                  <><Loader2 size={16} className="animate-spin" /> Criando conta...</>
                ) : (
                  <><CheckCircle2 size={16} /> Criar minha conta</>
                )}
              </button>
            </div>
          </form>
        )}

        <p className="text-center text-sm text-slate-500 mt-6">
          Já tem conta?{" "}
          <Link href="/login" className="text-violet-600 font-semibold hover:text-violet-800 transition-colors">
            Fazer login
          </Link>
        </p>
      </div>

      <p className="text-center text-xs text-slate-400 mt-4">
        Ao criar uma conta você concorda com os{" "}
        <span className="text-violet-500 cursor-pointer hover:underline">Termos de Uso</span>
        {" "}e a{" "}
        <span className="text-violet-500 cursor-pointer hover:underline">Política de Privacidade</span>
      </p>
    </div>
  );
}

export default function CadastroPage() {
  return <Suspense fallback={<div className="auth-root min-h-screen bg-[#f5f3ef] blueprint-grid-fine" />}><CadastroForm /></Suspense>;
}
