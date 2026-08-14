"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import {
  Users, MessageSquare, Plus, Send, Hash, Lock, Globe,
  ChevronRight, Loader2, X, AlertCircle, Crown,
  Building2, UserPlus, Trash2, Check, Mail,
  RefreshCw, Search, DollarSign,
} from "lucide-react";
import { FREE_TEST_MODE, getPlan } from "@/app/lib/plans";

// ── Types ─────────────────────────────────────────────────────────────────────

interface User { id: string; name: string; image?: string; role?: string; }
interface Message {
  id: string; channelId: string; content: string; type: string;
  isFromClient: boolean; clientName?: string; createdAt: string;
  user: User & { role?: string };
}
interface ChannelMember { id: string; userId: string; user: User; }
interface Channel {
  id: string; name: string; type: "TEAM"|"PROJECT"|"CLIENT";
  projectId?: string; unread: number;
  members: ChannelMember[];
  messages: Message[];
  project?: { id: string; name: string };
  _count: { messages: number };
}
interface StudioMember {
  id: string; userId: string; role: string;
  hourlyCost?: number; billableRate?: number; weeklyCapacityHours?: number;
  user: { id: string; name: string; email: string; image?: string };
}
interface Studio { id: string; name: string; plan: string; members: StudioMember[]; }

// ── Role config ────────────────────────────────────────────────────────────────

const ROLE_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  ADMIN:      { label: "Admin",      color: "text-violet-700", bg: "bg-violet-100" },
  ARQUITETO:  { label: "Arquiteto",  color: "text-blue-700",   bg: "bg-blue-100" },
  DESIGNER:   { label: "Designer",   color: "text-pink-700",   bg: "bg-pink-100" },
  ESTAGIARIO: { label: "Estagiário", color: "text-amber-700",  bg: "bg-amber-100" },
  CLIENTE:    { label: "Cliente",    color: "text-green-700",  bg: "bg-green-100" },
};

const CHANNEL_TYPE_CONFIG = {
  TEAM:    { icon: Hash,    label: "Equipe",   color: "text-violet-500" },
  PROJECT: { icon: Lock,    label: "Projeto",  color: "text-blue-500" },
  CLIENT:  { icon: Globe,   label: "Cliente",  color: "text-green-500" },
};

// ── Helpers ────────────────────────────────────────────────────────────────────

function Avatar({ name, size = "sm", role }: { name?: string; size?: "xs"|"sm"|"md"; role?: string }) {
  const initials = (name ?? "?").split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase();
  const sz = size === "xs" ? "w-6 h-6 text-xs" : size === "sm" ? "w-8 h-8 text-xs" : "w-10 h-10 text-sm";
  const cfg = role ? ROLE_CONFIG[role] : null;
  return (
    <div className={`${sz} rounded-full flex items-center justify-center font-bold flex-shrink-0 ${cfg ? cfg.bg + " " + cfg.color : "bg-violet-100 text-violet-700"}`}>
      {initials}
    </div>
  );
}

function RoleBadge({ role }: { role: string }) {
  const cfg = ROLE_CONFIG[role] ?? ROLE_CONFIG.ARQUITETO;
  return (
    <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${cfg.bg} ${cfg.color}`}>
      {cfg.label}
    </span>
  );
}

// ── New channel modal ──────────────────────────────────────────────────────────

function NewChannelModal({ onClose, onCreated }: {
  onClose: () => void;
  onCreated: (ch: Channel) => void;
}) {
  const [name, setName] = useState("");
  const [type, setType] = useState<"TEAM"|"PROJECT">("TEAM");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setError(""); setLoading(true);
    try {
      const res = await fetch("/api/channels", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, type }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      onCreated(data);
    } catch (e: unknown) { setError(e instanceof Error ? e.message : "Não foi possível criar o canal."); }
    finally { setLoading(false); }
  };

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white rounded-t-3xl sm:rounded-2xl w-full max-w-md shadow-2xl max-h-[92dvh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-b border-violet-100 flex-shrink-0">
          <h2 className="font-bold text-violet-900">Novo Canal</h2>
          <button type="button" aria-label="Fechar" onClick={onClose} className="w-11 h-11 -mr-2 flex items-center justify-center rounded-xl hover:bg-violet-50"><X size={19} className="text-slate-400" /></button>
        </div>
        <form onSubmit={submit} className="p-4 sm:p-6 space-y-4 overflow-y-auto">
          {error && <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-600 text-sm px-3 py-2.5 rounded-xl"><AlertCircle size={14} />{error}</div>}
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1.5">Nome do canal</label>
            <input value={name} onChange={e => setName(e.target.value)} required placeholder="ex: design, reuniões, geral"
              className="w-full min-h-12 border border-violet-200 rounded-xl px-3 py-2.5 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-violet-400" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-2">Tipo</label>
            <div className="grid grid-cols-2 gap-3">
              {(["TEAM","PROJECT"] as const).map(t => {
                const cfg = CHANNEL_TYPE_CONFIG[t];
                const Icon = cfg.icon;
                return (
                  <button key={t} type="button" onClick={() => setType(t)}
                    className={`min-h-12 p-3 rounded-xl border-2 text-sm font-medium flex items-center gap-2 transition-all ${type === t ? "border-violet-500 bg-violet-50 text-violet-700" : "border-slate-200 text-slate-500 hover:border-violet-300"}`}>
                    <Icon size={15} />{cfg.label}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="flex-1 min-h-12 py-2.5 border border-violet-200 rounded-xl text-sm font-semibold text-slate-500">Cancelar</button>
            <button type="submit" disabled={loading || !name.trim()} className="flex-1 min-h-12 py-2.5 bg-violet-600 text-white rounded-xl text-sm font-semibold hover:bg-violet-700 disabled:bg-violet-400 flex items-center justify-center gap-2">
              {loading ? <Loader2 size={14} className="animate-spin" /> : <Hash size={14} />}Criar canal
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Invite modal ───────────────────────────────────────────────────────────────

function InviteMemberModal({ onClose, onInvited }: {
  onClose: () => void;
  onInvited: () => void;
}) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("ARQUITETO");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setError(""); setLoading(true);
    try {
      const res = await fetch("/api/studio/members", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, role }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      onInvited();
    } catch (e: unknown) { setError(e instanceof Error ? e.message : "Não foi possível enviar o convite."); }
    finally { setLoading(false); }
  };

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white rounded-t-3xl sm:rounded-2xl w-full max-w-md shadow-2xl max-h-[92dvh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-b border-violet-100 flex-shrink-0">
          <h2 className="font-bold text-violet-900">Convidar Membro</h2>
          <button type="button" aria-label="Fechar" onClick={onClose} className="w-11 h-11 -mr-2 flex items-center justify-center rounded-xl hover:bg-violet-50"><X size={19} className="text-slate-400" /></button>
        </div>
        <form onSubmit={submit} className="p-4 sm:p-6 space-y-4 overflow-y-auto">
          {error && <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-600 text-sm px-3 py-2.5 rounded-xl"><AlertCircle size={14} />{error}</div>}
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1.5">Email do membro *</label>
            <div className="relative">
              <Mail size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input type="email" value={email} onChange={e => setEmail(e.target.value)} required placeholder="colega@email.com"
                className="w-full min-h-12 border border-violet-200 rounded-xl pl-9 pr-4 py-2.5 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-violet-400" />
            </div>
            <p className="text-xs text-slate-400 mt-1">O convite também pode ser enviado antes de a pessoa criar a conta</p>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-2">Cargo</label>
            <div className="grid grid-cols-2 gap-2">
              {["ARQUITETO","DESIGNER","ESTAGIARIO","ADMIN"].map(r => {
                const cfg = ROLE_CONFIG[r];
                return (
                  <button key={r} type="button" onClick={() => setRole(r)}
                    className={`min-h-11 px-3 py-2 rounded-xl border-2 text-xs font-semibold transition-all ${role === r ? `border-violet-500 ${cfg.bg} ${cfg.color}` : "border-slate-200 text-slate-500 hover:border-violet-300"}`}>
                    {cfg.label}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="flex-1 min-h-12 py-2.5 border border-violet-200 rounded-xl text-sm font-semibold text-slate-500">Cancelar</button>
            <button type="submit" disabled={loading || !email.trim()} className="flex-1 min-h-12 py-2.5 bg-violet-600 text-white rounded-xl text-sm font-semibold hover:bg-violet-700 disabled:bg-violet-400 flex items-center justify-center gap-2">
              {loading ? <Loader2 size={14} className="animate-spin" /> : <UserPlus size={14} />}Convidar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Chat component ─────────────────────────────────────────────────────────────

function Chat({ channel, currentUserId, onBack }: {
  channel: Channel; currentUserId: string; onBack: () => void;
}) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const pollRef = useRef<NodeJS.Timeout | null>(null);

  const fetchMessages = useCallback(async () => {
    const res = await fetch(`/api/channels/${channel.id}/messages`);
    if (res.ok) {
      const data = await res.json();
      setMessages(data.messages);
    }
    setLoading(false);
  }, [channel.id]);

  useEffect(() => {
    const frame = requestAnimationFrame(fetchMessages);
    pollRef.current = setInterval(fetchMessages, 3000);
    return () => {
      cancelAnimationFrame(frame);
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [fetchMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || sending) return;
    setSending(true);
    try {
      const res = await fetch(`/api/channels/${channel.id}/messages`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: text.trim() }),
      });
      if (res.ok) {
        const msg = await res.json();
        setMessages(prev => [...prev, msg]);
        setText("");
      }
    } finally { setSending(false); }
  };

  const TypeIcon = CHANNEL_TYPE_CONFIG[channel.type].icon;
  const typeColor = CHANNEL_TYPE_CONFIG[channel.type].color;

  // Group messages by sender (consecutive)
  const grouped = messages.reduce<Array<{ msg: Message; isFirst: boolean }>>((acc, msg, i) => {
    const prev = messages[i - 1];
    const isFirst = !prev || prev.user.id !== msg.user.id ||
      new Date(msg.createdAt).getTime() - new Date(prev.createdAt).getTime() > 5 * 60 * 1000;
    acc.push({ msg, isFirst });
    return acc;
  }, []);

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center gap-2 sm:gap-3 px-3 sm:px-5 py-2.5 sm:py-3.5 border-b border-violet-100 bg-white flex-shrink-0">
        <button aria-label="Voltar aos canais" onClick={onBack} className="md:hidden w-11 h-11 -ml-1 flex items-center justify-center rounded-xl text-violet-500 hover:text-violet-700 hover:bg-violet-50">
          <ChevronRight size={18} className="rotate-180" />
        </button>
        <TypeIcon size={16} className={typeColor} />
        <div className="flex-1 min-w-0">
          <p className="font-bold text-violet-900 text-sm leading-none">{channel.name}</p>
          <p className="text-xs text-slate-400 mt-0.5">{channel.members.length} membros · {channel._count.messages} mensagens</p>
        </div>
        <button aria-label="Atualizar mensagens" onClick={fetchMessages} className="w-11 h-11 flex items-center justify-center text-slate-400 hover:text-violet-500 rounded-xl hover:bg-violet-50">
          <RefreshCw size={14} />
        </button>
      </div>

      {/* Messages */}
      <div className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-5 py-4 space-y-1 bg-slate-50/50 overscroll-contain">
        {loading ? (
          <div className="flex items-center justify-center py-16"><Loader2 size={24} className="animate-spin text-violet-300" /></div>
        ) : messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <MessageSquare size={36} className="text-violet-200 mb-3" />
            <p className="text-slate-400 text-sm font-medium">Nenhuma mensagem ainda</p>
            <p className="text-xs text-slate-400 mt-1">Seja o primeiro a escrever!</p>
          </div>
        ) : (
          grouped.map(({ msg, isFirst }) => {
            const isMe = msg.user.id === currentUserId;
            const isClient = msg.isFromClient;
            return (
              <div key={msg.id} className={`flex gap-2.5 ${isMe ? "flex-row-reverse" : ""} ${isFirst ? "mt-4" : "mt-0.5"}`}>
                {isFirst && !isMe && (
                  <Avatar name={isClient ? msg.clientName ?? msg.user.name : msg.user.name} size="sm" role={isClient ? "CLIENTE" : msg.user.role} />
                )}
                {!isFirst && !isMe && <div className="w-8 flex-shrink-0" />}

                <div className={`max-w-[86%] sm:max-w-[70%] min-w-0 flex flex-col ${isMe ? "items-end" : "items-start"}`}>
                  {isFirst && (
                    <div className={`flex items-center gap-1.5 sm:gap-2 mb-1 flex-wrap ${isMe ? "flex-row-reverse" : ""}`}>
                      <span className="text-xs font-semibold text-slate-700">
                        {isClient ? (msg.clientName ?? msg.user.name) + " (cliente)" : isMe ? "Você" : msg.user.name}
                      </span>
                      {!isClient && msg.user.role && <RoleBadge role={msg.user.role} />}
                      <span className="text-xs text-slate-400">
                        {new Date(msg.createdAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
                      </span>
                    </div>
                  )}
                  <div className={`px-3.5 py-2.5 text-sm leading-relaxed break-words ${
                    isMe ? "bg-violet-600 text-white rounded-2xl rounded-tr-sm" :
                    isClient ? "bg-green-100 text-green-900 rounded-2xl rounded-tl-sm border border-green-200" :
                    "bg-white text-slate-700 rounded-2xl rounded-tl-sm border border-violet-100 shadow-sm"
                  }`}>
                    {msg.type === "STATUS_UPDATE" ? (
                      <span className="italic text-slate-500 text-xs">{msg.content}</span>
                    ) : msg.content}
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <form onSubmit={send} className="flex items-end gap-2 sm:gap-3 px-3 sm:px-5 py-3 border-t border-violet-100 bg-white flex-shrink-0 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <textarea
          value={text}
          onChange={e => setText(e.target.value)}
          onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }}
          placeholder={`Mensagem em #${channel.name}...`}
          rows={1}
          className="flex-1 min-h-12 border border-violet-200 rounded-xl px-3 sm:px-4 py-3 text-base sm:text-sm text-slate-700 placeholder-slate-300 focus:outline-none focus:ring-2 focus:ring-violet-400 resize-none"
          style={{ maxHeight: "120px" }}
        />
        <button type="submit" disabled={!text.trim() || sending}
          className="w-12 h-12 bg-violet-600 hover:bg-violet-700 disabled:bg-violet-300 text-white rounded-xl flex items-center justify-center transition-all flex-shrink-0">
          {sending ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
        </button>
      </form>
    </div>
  );
}

// ── Team panel ─────────────────────────────────────────────────────────────────

function TeamPanel({ studio, onUpdated }: { studio: Studio; onUpdated: () => void }) {
  const [showInvite, setShowInvite] = useState(false);
  const [updatingRole, setUpdatingRole] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  // Custo/hora — fundação de rentabilidade: define quanto custa e quanto se
  // cobra pela hora de cada colaborador, usada em todo lançamento futuro.
  const [expandedCost, setExpandedCost] = useState<string | null>(null);
  const [costForm, setCostForm] = useState<{ hourlyCost: string; billableRate: string; weeklyCapacityHours: string }>({ hourlyCost: "", billableRate: "", weeklyCapacityHours: "" });
  const [savingCost, setSavingCost] = useState(false);

  const updateRole = async (memberId: string, role: string) => {
    setUpdatingRole(memberId);
    await fetch("/api/studio/members", {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ memberId, role }),
    });
    setUpdatingRole(null);
    onUpdated();
  };

  const removeMember = async (memberId: string) => {
    if (!confirm("Remover este membro do estúdio?")) return;
    setRemoving(memberId);
    await fetch(`/api/studio/members?memberId=${memberId}`, { method: "DELETE" });
    setRemoving(null);
    onUpdated();
  };

  const openCostEditor = (member: StudioMember) => {
    setExpandedCost(member.id);
    setCostForm({
      hourlyCost: String(member.hourlyCost ?? 0),
      billableRate: String(member.billableRate ?? 0),
      weeklyCapacityHours: String(member.weeklyCapacityHours ?? 40),
    });
  };

  const saveCost = async (memberId: string) => {
    setSavingCost(true);
    try {
      await fetch("/api/studio/members", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          memberId,
          hourlyCost: Number(costForm.hourlyCost) || 0,
          billableRate: Number(costForm.billableRate) || 0,
          weeklyCapacityHours: Number(costForm.weeklyCapacityHours) || 40,
        }),
      });
      setExpandedCost(null);
      onUpdated();
    } finally {
      setSavingCost(false);
    }
  };

  return (
    <div className="flex flex-col h-full">
      {showInvite && (
        <InviteMemberModal
          onClose={() => setShowInvite(false)}
          onInvited={() => { setShowInvite(false); onUpdated(); }}
        />
      )}

      <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-violet-100 bg-white">
        <div className="flex items-center gap-2">
          <Users size={16} className="text-violet-500" />
          <span className="font-bold text-violet-900 text-sm">Equipe</span>
          <span className="text-xs text-violet-500 bg-violet-100 px-2 py-0.5 rounded-full font-semibold">{studio.members.length}</span>
        </div>
        <button onClick={() => setShowInvite(true)}
          className="min-h-11 flex items-center gap-1.5 text-xs font-semibold text-violet-600 hover:text-violet-800 bg-violet-50 hover:bg-violet-100 px-3 py-1.5 rounded-xl transition-all">
          <UserPlus size={13} /> Convidar
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-2">
        {studio.members.map(member => (
          <div key={member.id} className="bg-white rounded-xl border border-violet-100 p-3 hover:border-violet-200 transition-all">
            <div className="flex items-start gap-3 flex-wrap sm:flex-nowrap">
              <Avatar name={member.user.name} size="md" role={member.role} />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-slate-800 truncate">{member.user.name}</p>
                  {member.role === "ADMIN" && <Crown size={13} className="text-amber-500 flex-shrink-0" />}
                </div>
                <p className="text-xs text-slate-400 truncate">{member.user.email}</p>
                <div className="flex items-center gap-2 mt-2">
                  <RoleBadge role={member.role} />
                  {(member.hourlyCost ?? 0) > 0 && (
                    <span className="text-xs text-slate-400">R$ {member.hourlyCost}/h custo</span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1 flex-shrink-0 ml-11 sm:ml-0 -mt-1 sm:mt-0">
                <button onClick={() => expandedCost === member.id ? setExpandedCost(null) : openCostEditor(member)}
                  title="Custo/hora"
                  className={`p-1.5 rounded-lg transition-all ${expandedCost === member.id ? "bg-violet-100 text-violet-600" : "text-slate-300 hover:text-violet-500 hover:bg-violet-50"}`}>
                  <DollarSign size={13} />
                </button>
                {member.role !== "ADMIN" && (
                  <>
                    <select
                      value={member.role}
                      onChange={e => updateRole(member.id, e.target.value)}
                      disabled={updatingRole === member.id}
                      className="text-xs border border-violet-200 rounded-lg px-2 py-1 bg-white text-slate-600 focus:outline-none focus:ring-1 focus:ring-violet-400 disabled:opacity-50"
                    >
                      {["ARQUITETO","DESIGNER","ESTAGIARIO","ADMIN"].map(r => (
                        <option key={r} value={r}>{ROLE_CONFIG[r].label}</option>
                      ))}
                    </select>
                    <button onClick={() => removeMember(member.id)} disabled={removing === member.id}
                      className="p-1.5 rounded-lg text-slate-300 hover:text-red-500 hover:bg-red-50 transition-all disabled:opacity-50">
                      {removing === member.id ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Editor de custo/hora — fundação da rentabilidade por projeto */}
            {expandedCost === member.id && (
              <div className="mt-3 pt-3 border-t border-violet-100 grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Custo/hora (R$)</label>
                  <input type="number" min={0} value={costForm.hourlyCost}
                    onChange={e => setCostForm(f => ({ ...f, hourlyCost: e.target.value }))}
                    placeholder="0"
                    className="w-full border border-violet-200 rounded-lg px-2 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-violet-400" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Valor cobrado (R$)</label>
                  <input type="number" min={0} value={costForm.billableRate}
                    onChange={e => setCostForm(f => ({ ...f, billableRate: e.target.value }))}
                    placeholder="0"
                    className="w-full border border-violet-200 rounded-lg px-2 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-violet-400" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Capacidade (h/sem)</label>
                  <input type="number" min={0} max={168} value={costForm.weeklyCapacityHours}
                    onChange={e => setCostForm(f => ({ ...f, weeklyCapacityHours: e.target.value }))}
                    placeholder="40"
                    className="w-full border border-violet-200 rounded-lg px-2 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-violet-400" />
                </div>
                <div className="sm:col-span-3 flex justify-end gap-2 mt-1">
                  <button onClick={() => setExpandedCost(null)} className="text-xs text-slate-400 px-3 py-1.5 hover:text-slate-600">Cancelar</button>
                  <button onClick={() => saveCost(member.id)} disabled={savingCost}
                    className="flex items-center gap-1.5 text-xs font-semibold bg-violet-600 text-white px-3 py-1.5 rounded-lg hover:bg-violet-700 disabled:opacity-50">
                    {savingCost ? <Loader2 size={11} className="animate-spin" /> : <Check size={11} />}Salvar
                  </button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Studio info */}
      <div className="p-4 border-t border-violet-100">
        <div className="bg-violet-50 rounded-xl p-3 flex items-center gap-3">
          <div className="w-9 h-9 bg-violet-600 rounded-xl flex items-center justify-center flex-shrink-0">
            <Building2 size={16} className="text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold text-violet-900 truncate">{studio.name}</p>
            <p className="text-xs text-violet-500">
              {FREE_TEST_MODE ? "Acesso de teste gratuito" : `Plano ${getPlan(studio.plan).name}`}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Main component ─────────────────────────────────────────────────────────────

export default function Communication() {
  const [channels, setChannels] = useState<Channel[]>([]);
  const [studio, setStudio] = useState<Studio | null>(null);
  const [activeChannel, setActiveChannel] = useState<Channel | null>(null);
  const [tab, setTab] = useState<"channels"|"team">("channels");
  const [showNewChannel, setShowNewChannel] = useState(false);
  const [loading, setLoading] = useState(true);
  const [currentUserId, setCurrentUserId] = useState("");
  const [search, setSearch] = useState("");

  const loadAll = useCallback(async () => {
    const [chRes, stRes, sessionRes] = await Promise.all([
      fetch("/api/channels"),
      fetch("/api/studio"),
      fetch("/api/auth/session"),
    ]);
    if (chRes.ok) setChannels(await chRes.json());
    if (stRes.ok) setStudio(await stRes.json());
    if (sessionRes.ok) {
      const s = await sessionRes.json();
      setCurrentUserId(s?.user?.id ?? "");
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    const frame = requestAnimationFrame(loadAll);
    return () => cancelAnimationFrame(frame);
  }, [loadAll]);

  const filteredChannels = channels.filter(ch =>
    !search || ch.name.toLowerCase().includes(search.toLowerCase())
  );

  const totalUnread = channels.reduce((s, ch) => s + (ch.unread ?? 0), 0);

  if (loading) return (
    <div className="flex items-center justify-center h-96">
      <Loader2 size={28} className="animate-spin text-violet-400" />
    </div>
  );

  return (
    <div className="flex h-[calc(100dvh-9rem)] lg:h-dvh overflow-hidden bg-white">
      {showNewChannel && (
        <NewChannelModal onClose={() => setShowNewChannel(false)} onCreated={ch => {
          setChannels(prev => [...prev, ch]);
          setActiveChannel(ch);
          setShowNewChannel(false);
        }} />
      )}

      {/* Sidebar */}
      <div className={`w-full md:w-64 flex-shrink-0 border-r border-violet-100 flex-col ${activeChannel ? "hidden md:flex" : "flex"}`}>
        {/* Tabs */}
        <div className="flex items-center gap-1 p-3 border-b border-violet-100 bg-white">
          <button onClick={() => setTab("channels")}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold transition-all ${tab === "channels" ? "bg-violet-600 text-white" : "text-slate-500 hover:bg-violet-50"}`}>
            <MessageSquare size={13} />
            Canais
            {totalUnread > 0 && (
              <span className="bg-white text-violet-600 text-xs font-bold px-1.5 py-0.5 rounded-full min-w-[18px] text-center leading-none">
                {totalUnread}
              </span>
            )}
          </button>
          <button onClick={() => setTab("team")}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold transition-all ${tab === "team" ? "bg-violet-600 text-white" : "text-slate-500 hover:bg-violet-50"}`}>
            <Users size={13} />
            Equipe
          </button>
        </div>

        {tab === "channels" ? (
          <>
            <div className="px-3 pt-3 pb-2">
              <div className="relative">
                <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar canal..."
                  className="w-full min-h-11 pl-8 pr-3 py-2 bg-violet-50 border border-violet-100 rounded-xl text-base sm:text-xs text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-300" />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-2 py-1 space-y-0.5">
              {/* Group by type */}
              {(["TEAM","PROJECT","CLIENT"] as const).map(type => {
                const chsOfType = filteredChannels.filter(ch => ch.type === type);
                if (chsOfType.length === 0) return null;
                const cfg = CHANNEL_TYPE_CONFIG[type];
                const Icon = cfg.icon;
                return (
                  <div key={type} className="mb-2">
                    <div className="flex items-center gap-1.5 px-2 py-1.5">
                      <Icon size={11} className={cfg.color} />
                      <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">{cfg.label}</span>
                    </div>
                    {chsOfType.map(ch => (
                      <button key={ch.id} onClick={() => setActiveChannel(ch)}
                        className={`w-full min-h-11 flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left transition-all ${activeChannel?.id === ch.id ? "bg-violet-100 text-violet-800" : "hover:bg-violet-50 text-slate-600"}`}>
                        <Icon size={14} className={activeChannel?.id === ch.id ? "text-violet-600" : cfg.color} />
                        <span className={`text-sm flex-1 truncate ${ch.unread > 0 ? "font-bold text-slate-900" : "font-medium"}`}>
                          {ch.name}
                        </span>
                        {ch.unread > 0 && (
                          <span className="bg-violet-600 text-white text-xs font-bold px-1.5 py-0.5 rounded-full min-w-[18px] text-center">
                            {ch.unread}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                );
              })}

              {filteredChannels.length === 0 && (
                <div className="text-center py-8 text-xs text-slate-400">
                  {search ? "Nenhum canal encontrado" : "Nenhum canal ainda"}
                </div>
              )}
            </div>

            <div className="p-3 border-t border-violet-100">
              <button onClick={() => setShowNewChannel(true)}
                className="w-full min-h-12 flex items-center justify-center sm:justify-start gap-2 px-3 py-2.5 rounded-xl text-sm font-semibold text-violet-600 hover:bg-violet-50 border-2 border-dashed border-violet-200 hover:border-violet-400 transition-all">
                <Plus size={15} /> Novo canal
              </button>
            </div>
          </>
        ) : (
          studio && <TeamPanel studio={studio} onUpdated={loadAll} />
        )}
      </div>

      {/* Main area */}
      <div className={`flex-1 min-w-0 flex-col overflow-hidden ${activeChannel ? "flex" : "hidden md:flex"}`}>
        {activeChannel ? (
          <Chat channel={activeChannel} currentUserId={currentUserId} onBack={() => setActiveChannel(null)} />
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-center p-8 bg-slate-50/50">
            <div className="w-20 h-20 bg-violet-100 rounded-3xl flex items-center justify-center mb-5">
              <MessageSquare size={36} className="text-violet-400" />
            </div>
            <h2 className="text-xl font-bold text-violet-900 mb-2">Comunicação da Equipe</h2>
            <p className="text-slate-400 max-w-xs text-sm mb-6">
              Selecione um canal para começar a conversar com a equipe ou com clientes.
            </p>
            <div className="flex flex-col gap-3 w-full max-w-xs">
              {channels.slice(0, 3).map(ch => {
                const cfg = CHANNEL_TYPE_CONFIG[ch.type];
                const Icon = cfg.icon;
                return (
                  <button key={ch.id} onClick={() => setActiveChannel(ch)}
                    className="flex items-center gap-3 p-3 bg-white border border-violet-100 rounded-xl hover:border-violet-300 hover:shadow-sm transition-all">
                    <Icon size={16} className={cfg.color} />
                    <span className="text-sm font-semibold text-slate-700">{ch.name}</span>
                    {ch.unread > 0 && <span className="ml-auto bg-violet-600 text-white text-xs font-bold px-1.5 py-0.5 rounded-full">{ch.unread}</span>}
                  </button>
                );
              })}
              <button onClick={() => setShowNewChannel(true)}
                className="flex items-center justify-center gap-2 py-2.5 border-2 border-dashed border-violet-200 rounded-xl text-sm text-violet-500 font-semibold hover:border-violet-400 transition-all">
                <Plus size={14} /> Criar canal
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
