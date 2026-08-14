"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import Image from "next/image";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CreditCard,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LockKeyhole,
  MailCheck,
  Pencil,
  Save,
  ShieldCheck,
  Trash2,
  User,
  UserPlus,
  Users,
  Upload,
  X,
} from "lucide-react";
import { FREE_TEST_MODE, PLANS, type PlanKey } from "@/app/lib/plans";

type Role = "ADMIN" | "ARQUITETO" | "DESIGNER" | "ESTAGIARIO";
type SettingsTab = "conta" | "escritorio" | "equipe" | "plano" | "seguranca";

interface Member {
  id: string;
  userId: string;
  role: Role;
  hourlyCost: number;
  billableRate: number;
  weeklyCapacityHours: number;
  user: { id: string; name: string | null; email: string; image: string | null };
}

interface SettingsData {
  account: {
    id: string;
    name: string | null;
    email: string;
    image: string | null;
    hasPassword: boolean;
    createdAt: string;
  };
  studio: {
    id: string;
    name: string;
    slug: string;
    logoUrl: string | null;
    plan: string;
    approvalThreshold: number | null;
    members: Member[];
  };
  membership: { role: Role; canManageStudio: boolean };
}

interface BillingData {
  accessPlan: PlanKey;
  subscription: {
    status: string;
    currentPeriodEnd: string | null;
    trialEnd: string | null;
  };
  usage: {
    projects: { current: number; limit: number };
    members: { current: number; limit: number };
  };
  canManageBilling: boolean;
}

interface SettingsClientProps {
  onBack?: () => void;
  onNavigateToBilling?: () => void;
  onProfileUpdated?: (name: string) => void;
  onProfileImageUpdated?: (image: string) => void;
}

const ROLE_LABELS: Record<Role, string> = {
  ADMIN: "Administrador",
  ARQUITETO: "Arquiteto",
  DESIGNER: "Designer",
  ESTAGIARIO: "Estagiário",
};

const ALL_TABS = [
  { id: "conta", label: "Minha conta", description: "Dados pessoais", icon: User },
  { id: "escritorio", label: "Escritório", description: "Identidade e regras", icon: Building2 },
  { id: "equipe", label: "Equipe", description: "Membros e custos", icon: Users },
  { id: "plano", label: "Plano e uso", description: "Limites da assinatura", icon: CreditCard },
  { id: "seguranca", label: "Segurança", description: "Senha de acesso", icon: ShieldCheck },
] satisfies Array<{ id: SettingsTab; label: string; description: string; icon: typeof User }>;

const TABS = ALL_TABS.filter((tab) => !FREE_TEST_MODE || tab.id !== "plano");

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      typeof payload.error === "string" ? payload.error : "Não foi possível concluir a operação.",
    );
  }
  return payload as T;
}

function initials(name: string | null, email: string) {
  const source = name?.trim() || email;
  return source
    .split(/\s+|@/)
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function formatLimit(limit: number) {
  return limit === -1 ? "Ilimitado" : String(limit);
}

export default function SettingsClient({
  onBack,
  onNavigateToBilling,
  onProfileUpdated,
  onProfileImageUpdated,
}: SettingsClientProps) {
  const router = useRouter();
  const { update: updateSession } = useSession();
  const [activeTab, setActiveTab] = useState<SettingsTab>("conta");
  const [data, setData] = useState<SettingsData | null>(null);
  const [billing, setBilling] = useState<BillingData | null>(null);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [profileName, setProfileName] = useState("");
  const [studioForm, setStudioForm] = useState({ name: "", approvalThreshold: "" });
  const [emailChangeForm, setEmailChangeForm] = useState({ newEmail: "", currentPassword: "" });
  const [inviteForm, setInviteForm] = useState<{ email: string; role: Role }>({
    email: "",
    role: "ARQUITETO",
  });
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [memberForm, setMemberForm] = useState({
    role: "ARQUITETO" as Role,
    hourlyCost: "",
    billableRate: "",
    weeklyCapacityHours: "40",
  });
  const [passwordForm, setPasswordForm] = useState({ current: "", next: "", confirm: "" });
  const [showPasswords, setShowPasswords] = useState(false);

  const showToast = useCallback((type: "success" | "error", message: string) => {
    setToast({ type, message });
    window.setTimeout(() => setToast(null), 4500);
  }, []);

  const load = useCallback(async () => {
    try {
      const [settings, subscription] = await Promise.all([
        requestJson<SettingsData>("/api/settings"),
        requestJson<BillingData>("/api/billing/subscription"),
      ]);
      setData(settings);
      setBilling(subscription);
      setProfileName(settings.account.name ?? "");
      setStudioForm({
        name: settings.studio.name,
        approvalThreshold: settings.studio.approvalThreshold?.toString() ?? "",
      });
    } catch (error) {
      setPageError(error instanceof Error ? error.message : "Não foi possível carregar as configurações.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      requestJson<SettingsData>("/api/settings"),
      requestJson<BillingData>("/api/billing/subscription"),
    ])
      .then(([settings, subscription]) => {
        if (!active) return;
        setData(settings);
        setBilling(subscription);
        setProfileName(settings.account.name ?? "");
        setStudioForm({
          name: settings.studio.name,
          approvalThreshold: settings.studio.approvalThreshold?.toString() ?? "",
        });
      })
      .catch((error: unknown) => {
        if (active) {
          setPageError(error instanceof Error ? error.message : "Não foi possível carregar as configurações.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const plan = billing?.accessPlan ?? "free";
  const planDetails = PLANS[plan];
  const canManageStudio = data?.membership.canManageStudio === true;
  const memberUsage = billing?.usage.members;
  const memberLimitReached = Boolean(
    memberUsage && memberUsage.limit !== -1 && memberUsage.current >= memberUsage.limit,
  );

  const runMutation = async (key: string, action: () => Promise<void>) => {
    setBusy(key);
    try {
      await action();
    } catch (error) {
      showToast("error", error instanceof Error ? error.message : "Não foi possível salvar.");
    } finally {
      setBusy(null);
    }
  };

  const saveProfile = () =>
    runMutation("profile", async () => {
      const result = await requestJson<{ user: { name: string }; message: string }>("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ section: "profile", name: profileName }),
      });
      setData((current) =>
        current ? { ...current, account: { ...current.account, name: result.user.name } } : current,
      );
      onProfileUpdated?.(result.user.name);
      await updateSession({ name: result.user.name });
      showToast("success", result.message);
    });

  const uploadImage = (kind: "profile" | "studioLogo", file: File) =>
    runMutation(`image-${kind}`, async () => {
      const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
      if (!allowedTypes.has(file.type) || file.size > 5 * 1024 * 1024) {
        throw new Error("Escolha uma imagem JPG, PNG ou WebP com no máximo 5 MB.");
      }

      const upload = await requestJson<{ signedUrl: string; path: string; contentType: string }>(
        "/api/settings/image",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ kind, contentType: file.type, size: file.size }),
        },
      );
      const storageResponse = await fetch(upload.signedUrl, {
        method: "PUT",
        headers: { "Content-Type": upload.contentType },
        body: file,
      });
      if (!storageResponse.ok) throw new Error("O armazenamento recusou o envio da imagem.");

      const confirmed = await requestJson<{ imageUrl: string }>("/api/settings/image", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, path: upload.path }),
      });
      setData((current) => {
        if (!current) return current;
        if (kind === "profile") {
          return {
            ...current,
            account: { ...current.account, image: confirmed.imageUrl },
            studio: {
              ...current.studio,
              members: current.studio.members.map((member) =>
                member.userId === current.account.id
                  ? { ...member, user: { ...member.user, image: confirmed.imageUrl } }
                  : member,
              ),
            },
          };
        }
        return { ...current, studio: { ...current.studio, logoUrl: confirmed.imageUrl } };
      });
      if (kind === "profile") {
        onProfileImageUpdated?.(confirmed.imageUrl);
        await updateSession({ image: confirmed.imageUrl });
      }
      showToast("success", kind === "profile" ? "Foto de perfil atualizada." : "Logotipo atualizado.");
    });

  const requestEmailChange = () =>
    runMutation("email-change", async () => {
      const result = await requestJson<{ message: string }>("/api/settings/email-change", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(emailChangeForm),
      });
      setEmailChangeForm({ newEmail: "", currentPassword: "" });
      showToast("success", result.message);
    });

  const saveStudio = () =>
    runMutation("studio", async () => {
      const threshold = studioForm.approvalThreshold.trim();
      const updated = await requestJson<SettingsData["studio"]>("/api/studio", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: studioForm.name,
          approvalThreshold: threshold ? Number(threshold) : null,
        }),
      });
      setData((current) =>
        current ? { ...current, studio: { ...current.studio, ...updated } } : current,
      );
      showToast("success", "Dados do escritório atualizados.");
    });

  const inviteMember = () =>
    runMutation("invite", async () => {
      const result = await requestJson<{ message: string }>("/api/studio/members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(inviteForm),
      });
      setInviteForm({ email: "", role: "ARQUITETO" });
      showToast("success", result.message);
    });

  const beginMemberEdit = (member: Member) => {
    setEditingMemberId(member.id);
    setMemberForm({
      role: member.role,
      hourlyCost: String(member.hourlyCost),
      billableRate: String(member.billableRate),
      weeklyCapacityHours: String(member.weeklyCapacityHours),
    });
  };

  const saveMember = (memberId: string) =>
    runMutation(`member-${memberId}`, async () => {
      await requestJson("/api/studio/members", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          memberId,
          role: memberForm.role,
          hourlyCost: Number(memberForm.hourlyCost) || 0,
          billableRate: Number(memberForm.billableRate) || 0,
          weeklyCapacityHours: Number(memberForm.weeklyCapacityHours) || 0,
        }),
      });
      setEditingMemberId(null);
      await load();
      showToast("success", "Membro atualizado.");
    });

  const removeMember = (member: Member) => {
    if (!window.confirm(`Remover ${member.user.name ?? member.user.email} do escritório?`)) return;
    void runMutation(`remove-${member.id}`, async () => {
      await requestJson(`/api/studio/members?memberId=${encodeURIComponent(member.id)}`, {
        method: "DELETE",
      });
      await load();
      showToast("success", "Membro removido do escritório.");
    });
  };

  const savePassword = () =>
    runMutation("password", async () => {
      if (passwordForm.next !== passwordForm.confirm) {
        throw new Error("A confirmação não corresponde à nova senha.");
      }
      const result = await requestJson<{ message: string; reauthenticate?: boolean }>("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          section: "password",
          currentPassword: passwordForm.current,
          newPassword: passwordForm.next,
        }),
      });
      setPasswordForm({ current: "", next: "", confirm: "" });
      if (result.reauthenticate) {
        await signOut({ callbackUrl: "/login?senha=alterada" });
        return;
      }
      showToast("success", result.message);
    });

  const goBack = onBack ?? (() => router.push("/dashboard"));
  const goToBilling = onNavigateToBilling ?? (() => router.push("/dashboard/billing"));

  if (loading) {
    return (
      <div className="dashboard-root flex min-h-screen items-center justify-center bg-[#f5f3ef]">
        <Loader2 size={28} className="animate-spin text-[#FF4D00]" />
      </div>
    );
  }

  if (!data || pageError) {
    return (
      <div className="dashboard-root flex min-h-screen items-center justify-center bg-[#f5f3ef] p-6">
        <div className="max-w-md border border-black/10 bg-white p-7 text-center shadow-sm">
          <X size={26} className="mx-auto text-red-600" />
          <h1 className="mt-4 font-display text-xl font-bold">Não foi possível abrir as configurações</h1>
          <p className="mt-2 text-sm text-black/50">{pageError}</p>
          <button onClick={() => { setPageError(""); setLoading(true); void load(); }} className="mt-5 bg-[#0f0f0f] px-4 py-2.5 text-sm font-bold text-white">
            Tentar novamente
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="dashboard-root min-h-screen bg-[#f5f3ef] p-4 text-[#0f0f0f] sm:p-6 lg:p-8">
      {toast && (
        <div className={`fixed right-5 top-5 z-50 flex max-w-sm items-center gap-3 border px-4 py-3 text-sm font-semibold shadow-xl ${toast.type === "success" ? "border-green-700 bg-green-700 text-white" : "border-red-700 bg-red-700 text-white"}`} role="status">
          {toast.type === "success" ? <Check size={16} /> : <X size={16} />}
          {toast.message}
        </div>
      )}

      <div className="mx-auto max-w-6xl">
        <header className="mb-7 flex items-start gap-4">
          <button onClick={goBack} className="flex h-10 w-10 flex-none items-center justify-center border border-black/15 bg-white transition-colors hover:bg-black hover:text-white" aria-label="Voltar ao dashboard">
            <ArrowLeft size={17} />
          </button>
          <div>
            <p className="font-mono-tech text-[10px] tracking-[.16em] text-[#FF4D00]">ADMINISTRAÇÃO / PREFERÊNCIAS</p>
            <h1 className="mt-1 font-display text-3xl font-bold tracking-tight">Configurações</h1>
            <p className="mt-1 text-sm text-black/50">
              {FREE_TEST_MODE
                ? "Gerencie sua conta, escritório e equipe durante o período de testes gratuitos."
                : "Gerencie sua conta, escritório, equipe e assinatura."}
            </p>
          </div>
        </header>

        <div className="grid gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
          <nav className="h-fit border border-black/10 bg-white p-2 lg:sticky lg:top-6" aria-label="Seções de configurações">
            {TABS.map(({ id, label, description, icon: Icon }) => (
              <button key={id} onClick={() => setActiveTab(id)} className={`flex w-full items-center gap-3 px-3 py-3 text-left transition-colors ${activeTab === id ? "bg-[#0f0f0f] text-white" : "text-black/55 hover:bg-[#f5f3ef] hover:text-black"}`}>
                <Icon size={17} className={activeTab === id ? "text-[#FF4D00]" : "text-black/35"} />
                <span className="min-w-0">
                  <span className="block text-sm font-bold">{label}</span>
                  <span className={`block truncate text-[11px] ${activeTab === id ? "text-white/45" : "text-black/35"}`}>{description}</span>
                </span>
              </button>
            ))}
          </nav>

          <main className="min-w-0">
            {activeTab === "conta" && (
              <section className="border border-black/10 bg-white">
                <SectionHeader eyebrow="CONTA" title="Informações pessoais" description="Esses dados identificam você para a equipe e nos registros do projeto." />
                <div className="p-5 sm:p-7">
                  <div className="mb-7 flex flex-wrap items-center gap-4 border-b border-black/10 pb-6">
                    <ImagePreview src={data.account.image} alt="Foto de perfil" fallback={initials(data.account.name, data.account.email)} className="h-16 w-16 rounded-full bg-[#FF4D00] text-lg text-white" />
                    <div className="min-w-0 flex-1">
                      <p className="font-display text-lg font-bold">{data.account.name ?? "Usuário"}</p>
                      <p className="text-sm text-black/45">{ROLE_LABELS[data.membership.role]}</p>
                    </div>
                    <label className={`settings-secondary-button cursor-pointer ${busy === "image-profile" ? "pointer-events-none opacity-50" : ""}`}>
                      {busy === "image-profile" ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                      {data.account.image ? "Atualizar foto" : "Adicionar foto"}
                      <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy === "image-profile"} className="sr-only" onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; if (file) void uploadImage("profile", file); }} />
                    </label>
                  </div>
                  <div className="grid gap-5 sm:grid-cols-2">
                    <Field label="Nome completo">
                      <input value={profileName} onChange={(event) => setProfileName(event.target.value)} maxLength={80} className="settings-input" autoComplete="name" />
                    </Field>
                    <Field label="Email de acesso" hint="Para trocar, confirme o novo endereço pelo link enviado.">
                      <input value={data.account.email} readOnly className="settings-input cursor-not-allowed bg-black/[.035] text-black/45" />
                    </Field>
                  </div>
                  <ActionRow>
                    <button onClick={() => void saveProfile()} disabled={busy === "profile" || profileName.trim().length < 2} className="settings-primary-button">
                      {busy === "profile" ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />} Salvar perfil
                    </button>
                  </ActionRow>
                  <div className="mt-8 border border-black/10 bg-[#f5f3ef] p-4 sm:p-5">
                    <div className="flex items-start gap-3">
                      <MailCheck size={18} className="mt-0.5 flex-none text-[#FF4D00]" />
                      <div><p className="text-sm font-bold">Alterar email de acesso</p><p className="mt-1 text-xs leading-5 text-black/45">Enviaremos uma verificação ao novo endereço. O email atual só será substituído depois da confirmação.</p></div>
                    </div>
                    <div className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
                      <input aria-label="Novo email" type="email" value={emailChangeForm.newEmail} onChange={(event) => setEmailChangeForm((current) => ({ ...current, newEmail: event.target.value }))} placeholder="novo@email.com" autoComplete="email" className="settings-input bg-white" />
                      <input aria-label="Senha atual para alterar o email" type={showPasswords ? "text" : "password"} value={emailChangeForm.currentPassword} onChange={(event) => setEmailChangeForm((current) => ({ ...current, currentPassword: event.target.value }))} placeholder="Senha atual" autoComplete="current-password" className="settings-input bg-white" />
                      <button onClick={() => void requestEmailChange()} disabled={busy === "email-change" || !emailChangeForm.newEmail || !emailChangeForm.currentPassword} className="settings-primary-button justify-center">
                        {busy === "email-change" ? <Loader2 size={15} className="animate-spin" /> : <MailCheck size={15} />} Verificar email
                      </button>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {activeTab === "escritorio" && (
              <section className="border border-black/10 bg-white">
                <SectionHeader eyebrow="ESCRITÓRIO" title="Identidade e regras" description="Configure como o escritório aparece e quando uma cotação exige aprovação administrativa." />
                <div className="p-5 sm:p-7">
                  {!canManageStudio && <PermissionNotice />}
                  <div className="mb-7 flex flex-wrap items-center gap-4 border-b border-black/10 pb-6">
                    <ImagePreview src={data.studio.logoUrl} alt={`Logo de ${data.studio.name}`} fallback={<Building2 size={24} />} className="h-20 w-20 bg-[#0f0f0f] text-white" />
                    <div className="min-w-0 flex-1"><p className="text-sm font-bold">Logotipo do escritório</p><p className="mt-1 text-xs leading-5 text-black/40">JPG, PNG ou WebP, até 5 MB. Prefira uma imagem quadrada.</p></div>
                    {canManageStudio ? (
                      <label className={`settings-secondary-button cursor-pointer ${busy === "image-studioLogo" ? "pointer-events-none opacity-50" : ""}`}>
                        {busy === "image-studioLogo" ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                        {data.studio.logoUrl ? "Atualizar logo" : "Adicionar logo"}
                        <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy === "image-studioLogo"} className="sr-only" onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; if (file) void uploadImage("studioLogo", file); }} />
                      </label>
                    ) : null}
                  </div>
                  <div className="grid gap-5 sm:grid-cols-2">
                    <Field label="Nome do escritório">
                      <input value={studioForm.name} onChange={(event) => setStudioForm((current) => ({ ...current, name: event.target.value }))} disabled={!canManageStudio} className="settings-input" />
                    </Field>
                    <Field label="Identificador" hint="Usado internamente e mantido estável.">
                      <input value={data.studio.slug} readOnly className="settings-input cursor-not-allowed bg-black/[.035] text-black/45" />
                    </Field>
                    <Field label="Aprovação obrigatória acima de" hint="Deixe vazio para não exigir aprovação por valor.">
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-black/35">R$</span>
                        <input type="number" min="0" step="0.01" value={studioForm.approvalThreshold} onChange={(event) => setStudioForm((current) => ({ ...current, approvalThreshold: event.target.value }))} disabled={!canManageStudio} placeholder="Ex.: 10000" className="settings-input settings-input-prefix" />
                      </div>
                    </Field>
                  </div>
                  {canManageStudio && (
                    <ActionRow>
                      <button onClick={() => void saveStudio()} disabled={busy === "studio" || studioForm.name.trim().length < 2} className="settings-primary-button">
                        {busy === "studio" ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />} Salvar escritório
                      </button>
                    </ActionRow>
                  )}
                </div>
              </section>
            )}

            {activeTab === "equipe" && (
              <section className="border border-black/10 bg-white">
                <SectionHeader eyebrow="EQUIPE" title="Membros e custos" description="Defina acessos, custo interno, valor cobrado e capacidade semanal de cada pessoa." />
                <div className="p-5 sm:p-7">
                  <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border border-black/10 bg-[#f5f3ef] p-4">
                    <div>
                      <p className="text-sm font-bold">{data.studio.members.length} membro(s) no escritório</p>
                      <p className="mt-0.5 text-xs text-black/45">Limite do plano: {formatLimit(billing?.usage.members.limit ?? 0)}</p>
                    </div>
                    {memberLimitReached && <button onClick={goToBilling} className="flex items-center gap-2 text-xs font-bold text-[#d94100]">Aumentar limite <ArrowRight size={13} /></button>}
                  </div>

                  {canManageStudio ? (
                    <div className="mb-7 border border-black/10 p-4">
                      <div className="mb-3 flex items-center gap-2"><UserPlus size={16} className="text-[#FF4D00]" /><p className="text-sm font-bold">Convidar novo membro</p></div>
                      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_180px_auto]">
                        <input type="email" value={inviteForm.email} onChange={(event) => setInviteForm((current) => ({ ...current, email: event.target.value }))} placeholder="profissional@email.com" className="settings-input" />
                        <select value={inviteForm.role} onChange={(event) => setInviteForm((current) => ({ ...current, role: event.target.value as Role }))} className="settings-input">
                          {(Object.keys(ROLE_LABELS) as Role[]).map((role) => <option key={role} value={role}>{ROLE_LABELS[role]}</option>)}
                        </select>
                        <button onClick={() => void inviteMember()} disabled={busy === "invite" || !inviteForm.email.trim() || memberLimitReached} className="settings-primary-button justify-center">
                          {busy === "invite" ? <Loader2 size={15} className="animate-spin" /> : <UserPlus size={15} />} Convidar
                        </button>
                      </div>
                      {memberLimitReached && <p className="mt-2 text-xs font-medium text-red-700">O limite de membros foi atingido. Faça upgrade antes de enviar outro convite.</p>}
                    </div>
                  ) : <PermissionNotice />}

                  <div className="space-y-3">
                    {data.studio.members.map((member) => {
                      const isCurrentUser = member.userId === data.account.id;
                      const editing = editingMemberId === member.id;
                      return (
                        <article key={member.id} className="border border-black/10">
                          <div className="flex flex-wrap items-center gap-3 p-4">
                            <ImagePreview src={member.user.image} alt={`Foto de ${member.user.name ?? member.user.email}`} fallback={initials(member.user.name, member.user.email)} className="h-10 w-10 rounded-full bg-[#0f0f0f] text-xs text-white" />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2"><p className="truncate text-sm font-bold">{member.user.name ?? "Sem nome"}</p>{isCurrentUser && <span className="bg-[#FF4D00]/10 px-2 py-0.5 text-[10px] font-bold text-[#d94100]">VOCÊ</span>}</div>
                              <p className="truncate text-xs text-black/40">{member.user.email}</p>
                            </div>
                            <div className="text-right">
                              <p className="text-xs font-bold">{ROLE_LABELS[member.role]}</p>
                              <p className="mt-0.5 text-[11px] text-black/40">R$ {member.hourlyCost.toFixed(2)}/h · {member.weeklyCapacityHours}h/sem</p>
                            </div>
                            {canManageStudio && (
                              <div className="flex gap-1">
                                <button onClick={() => editing ? setEditingMemberId(null) : beginMemberEdit(member)} className="p-2 text-black/35 hover:bg-[#f5f3ef] hover:text-black" aria-label={`Editar ${member.user.name ?? member.user.email}`}><Pencil size={15} /></button>
                                {!isCurrentUser && <button onClick={() => removeMember(member)} disabled={busy === `remove-${member.id}`} className="p-2 text-black/35 hover:bg-red-50 hover:text-red-700" aria-label={`Remover ${member.user.name ?? member.user.email}`}>{busy === `remove-${member.id}` ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />}</button>}
                              </div>
                            )}
                          </div>
                          {editing && (
                            <div className="border-t border-black/10 bg-[#f5f3ef] p-4">
                              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                                <Field label="Função"><select value={memberForm.role} onChange={(event) => setMemberForm((current) => ({ ...current, role: event.target.value as Role }))} className="settings-input bg-white">{(Object.keys(ROLE_LABELS) as Role[]).map((role) => <option key={role} value={role}>{ROLE_LABELS[role]}</option>)}</select></Field>
                                <Field label="Custo interno / hora"><input type="number" min="0" step="0.01" value={memberForm.hourlyCost} onChange={(event) => setMemberForm((current) => ({ ...current, hourlyCost: event.target.value }))} className="settings-input bg-white" /></Field>
                                <Field label="Valor cobrado / hora"><input type="number" min="0" step="0.01" value={memberForm.billableRate} onChange={(event) => setMemberForm((current) => ({ ...current, billableRate: event.target.value }))} className="settings-input bg-white" /></Field>
                                <Field label="Capacidade semanal"><input type="number" min="0" max="168" step="0.5" value={memberForm.weeklyCapacityHours} onChange={(event) => setMemberForm((current) => ({ ...current, weeklyCapacityHours: event.target.value }))} className="settings-input bg-white" /></Field>
                              </div>
                              <div className="mt-4 flex justify-end gap-2">
                                <button onClick={() => setEditingMemberId(null)} className="px-3 py-2 text-xs font-semibold text-black/45 hover:text-black">Cancelar</button>
                                <button onClick={() => void saveMember(member.id)} disabled={busy === `member-${member.id}`} className="settings-primary-button">
                                  {busy === `member-${member.id}` ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} Salvar membro
                                </button>
                              </div>
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                </div>
              </section>
            )}

            {!FREE_TEST_MODE && activeTab === "plano" && (
              <section className="border border-black/10 bg-white">
                <SectionHeader eyebrow="ASSINATURA" title={`Plano ${planDetails.name}`} description="Acompanhe o consumo dos limites contratados e acesse a gestão de pagamento." />
                <div className="p-5 sm:p-7">
                  <div className="mb-6 grid gap-4 sm:grid-cols-2">
                    <UsageCard label="Projetos ativos" current={billing?.usage.projects.current ?? 0} limit={billing?.usage.projects.limit ?? 0} />
                    <UsageCard label="Membros da equipe" current={billing?.usage.members.current ?? 0} limit={billing?.usage.members.limit ?? 0} />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-4 border border-black/10 bg-[#0f0f0f] p-5 text-white">
                    <div>
                      <p className="font-mono-tech text-[10px] tracking-[.14em] text-[#FF4D00]">PLANO ATUAL</p>
                      <p className="mt-1 font-display text-2xl font-bold">{planDetails.name}</p>
                      <p className="mt-1 text-xs text-white/45">Status: {billing?.subscription.status ?? "ACTIVE"}</p>
                    </div>
                    <button onClick={goToBilling} className="flex items-center gap-2 bg-[#FF4D00] px-4 py-3 text-sm font-bold text-white hover:bg-[#d94100]">Gerenciar plano <ArrowRight size={15} /></button>
                  </div>
                </div>
              </section>
            )}

            {activeTab === "seguranca" && (
              <section className="border border-black/10 bg-white">
                <SectionHeader eyebrow="SEGURANÇA" title="Alterar senha" description="Use uma senha exclusiva, com pelo menos 8 caracteres, uma letra maiúscula e um número." />
                <div className="p-5 sm:p-7">
                  {!data.account.hasPassword ? (
                    <div className="flex gap-3 border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"><LockKeyhole size={17} className="mt-0.5 flex-none" /><p>Esta conta utiliza um provedor externo e não possui senha local.</p></div>
                  ) : (
                    <div className="max-w-lg space-y-5">
                      <Field label="Senha atual"><PasswordInput value={passwordForm.current} onChange={(value) => setPasswordForm((current) => ({ ...current, current: value }))} visible={showPasswords} autoComplete="current-password" /></Field>
                      <Field label="Nova senha"><PasswordInput value={passwordForm.next} onChange={(value) => setPasswordForm((current) => ({ ...current, next: value }))} visible={showPasswords} autoComplete="new-password" /></Field>
                      <Field label="Confirmar nova senha"><PasswordInput value={passwordForm.confirm} onChange={(value) => setPasswordForm((current) => ({ ...current, confirm: value }))} visible={showPasswords} autoComplete="new-password" /></Field>
                      <label className="flex cursor-pointer items-center gap-2 text-xs text-black/50"><input type="checkbox" checked={showPasswords} onChange={(event) => setShowPasswords(event.target.checked)} className="accent-[#FF4D00]" />{showPasswords ? <EyeOff size={14} /> : <Eye size={14} />} Mostrar senhas</label>
                      <ActionRow>
                        <button onClick={() => void savePassword()} disabled={busy === "password" || !passwordForm.current || !passwordForm.next || !passwordForm.confirm} className="settings-primary-button">
                          {busy === "password" ? <Loader2 size={15} className="animate-spin" /> : <KeyRound size={15} />} Atualizar senha
                        </button>
                      </ActionRow>
                    </div>
                  )}
                </div>
              </section>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}

function SectionHeader({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  return <header className="border-b border-black/10 p-5 sm:p-7"><p className="font-mono-tech text-[10px] tracking-[.15em] text-[#FF4D00]">{eyebrow}</p><h2 className="mt-1 font-display text-xl font-bold">{title}</h2><p className="mt-1 max-w-2xl text-sm leading-6 text-black/45">{description}</p></header>;
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return <label className="block"><span className="mb-1.5 block text-xs font-bold text-black/65">{label}</span>{children}{hint && <span className="mt-1.5 block text-[11px] leading-4 text-black/35">{hint}</span>}</label>;
}

function ActionRow({ children }: { children: React.ReactNode }) {
  return <div className="mt-7 flex justify-end border-t border-black/10 pt-5">{children}</div>;
}

function PermissionNotice() {
  return <div className="mb-5 flex gap-3 border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"><LockKeyhole size={17} className="mt-0.5 flex-none" /><div><p className="font-bold">Somente para administradores</p><p className="mt-0.5 text-xs leading-5">Você pode consultar estas informações, mas apenas um administrador pode alterá-las.</p></div></div>;
}

function UsageCard({ label, current, limit }: { label: string; current: number; limit: number }) {
  const percentage = limit === -1 ? 18 : limit > 0 ? Math.min((current / limit) * 100, 100) : 0;
  return <div className="border border-black/10 p-4"><div className="flex items-center justify-between"><p className="text-sm font-bold">{label}</p><span className="font-mono-tech text-xs text-black/45">{current} / {formatLimit(limit)}</span></div><div className="mt-4 h-2 bg-black/10"><div className={`h-full ${limit !== -1 && percentage >= 100 ? "bg-red-600" : "bg-[#FF4D00]"}`} style={{ width: `${percentage}%` }} /></div></div>;
}

function PasswordInput({ value, onChange, visible, autoComplete }: { value: string; onChange: (value: string) => void; visible: boolean; autoComplete: string }) {
  return <input type={visible ? "text" : "password"} value={value} onChange={(event) => onChange(event.target.value)} className="settings-input" autoComplete={autoComplete} />;
}

function ImagePreview({ src, alt, fallback, className }: { src: string | null; alt: string; fallback: React.ReactNode; className: string }) {
  return <div className={`relative flex flex-none items-center justify-center overflow-hidden font-display font-bold ${className}`}>{src ? <Image src={src} alt={alt} fill sizes="80px" className="object-cover" unoptimized /> : fallback}</div>;
}
