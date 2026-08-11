"use client";
import { useEffect, useState, useRef, useCallback } from "react";
import { useParams } from "next/navigation";
import {
  CheckCircle2, Circle, Zap, AlertCircle, XCircle,
  MessageSquare, ThumbsUp, ThumbsDown, Loader2, Send, Download,
  Calendar, MapPin, FileText, Clock, Star, ArrowRight, Lock,
  RefreshCw, ChevronRight, ChevronLeft, Image as ImageIcon, File as FileIcon,
} from "lucide-react";
import BrandLogo from "@/app/components/BrandLogo";

// ── Types ─────────────────────────────────────────────────────────────────────
interface StageFile {
  id: string;
  name: string;
  url: string;
  mimeType?: string;
  description?: string;
  version?: number;
  approvalStatus?: "PENDING" | "APPROVED" | "CHANGES_REQUESTED";
  clientFeedback?: string | null;
  reviewedAt?: string | null;
  createdAt: string;
}
interface Deliverable { id: string; name: string; done: boolean; fileUrl?: string; }
interface Comment { id: string; content: string; createdAt: string; user: { id: string; name: string; role?: string }; }
interface Stage {
  id: string; name: string; description?: string;
  status: "PENDENTE"|"EM_ANDAMENTO"|"APROVACAO"|"APROVADO"|"REPROVADO";
  progress: number; order: number; startDate?: string; endDate?: string;
  deliverables: Deliverable[]; files: StageFile[]; comments: Comment[];
}
interface ChangeRequest {
  id: string; title: string; description: string; impactHours: number; impactAmount: number; impactDays: number;
  status: "PENDING"|"APPROVED"|"REJECTED"; clientFeedback?: string | null; createdAt: string;
  requestedBy?: { name?: string | null };
}
type BriefingValue = string | string[] | number | null | undefined;
interface Project {
  id: string; name: string; clientName: string; type: string; status: string;
  progress: number; area?: number; address?: string;
  startDate?: string; endDate?: string; description?: string;
  stages: Stage[]; hasBriefing: boolean; briefingData: Record<string, BriefingValue> | null; changeRequests: ChangeRequest[];
}
interface Studio { name: string; logoUrl?: string; }

// ── Config ────────────────────────────────────────────────────────────────────
const SS = {
  PENDENTE:     { label: "Pendente",                color: "text-slate-400",  bg: "bg-slate-100",  border: "border-slate-200",  dot: "bg-slate-300",  icon: Circle },
  EM_ANDAMENTO: { label: "Em andamento",             color: "text-blue-600",   bg: "bg-blue-50",    border: "border-blue-200",   dot: "bg-blue-400",   icon: Zap },
  APROVACAO:    { label: "Aguardando sua aprovação", color: "text-amber-600",  bg: "bg-amber-50",   border: "border-amber-300",  dot: "bg-amber-400",  icon: AlertCircle },
  APROVADO:     { label: "Aprovado por você ✓",      color: "text-green-600",  bg: "bg-green-50",   border: "border-green-200",  dot: "bg-green-500",  icon: CheckCircle2 },
  REPROVADO:    { label: "Alterações solicitadas",   color: "text-red-600",    bg: "bg-red-50",     border: "border-red-200",    dot: "bg-red-400",    icon: XCircle },
} as const;

const PS: Record<string,string> = {
  BRIEFING:"Briefing", CONCEITO:"Conceito", ANTEPROJETO:"Anteprojeto",
  EXECUTIVO:"Executivo", OBRA:"Em Obra", ENTREGUE:"Entregue",
};

const BRIEFING_SECTIONS = [
  { id:"s1", title:"Perfil & Família", fields:[
    { id:"pessoas", label:"Quantas pessoas morarão?", type:"text", placeholder:"Ex: Casal + 2 filhos" },
    { id:"pets", label:"Pets?", type:"select", options:["Não","Sim — cachorro pequeno","Sim — cachorro grande","Sim — gato","Outros"] },
    { id:"lifestyle", label:"Estilo de vida", type:"multi", options:["Recebo amigos frequentemente","Home office","Viajo bastante","Priorizo privacidade"] },
    { id:"rotina", label:"Descreva sua rotina em casa", type:"textarea", placeholder:"Como é um dia típico..." },
  ]},
  { id:"s2", title:"Referências Estéticas", fields:[
    { id:"estilo", label:"Estilo preferido", type:"multi", options:["Minimalista","Contemporâneo","Clássico","Industrial","Escandinavo","Japandi","Tropical","Rústico"] },
    { id:"cores", label:"Paleta de cores", type:"multi", options:["Neutros","Tons terrosos","Cores frias","Cores quentes","Preto e branco","Madeiras em evidência"] },
    { id:"refs", label:"Referências (links ou nomes)", type:"textarea", placeholder:"Pinterest, Instagram, projetos que admira..." },
  ]},
  { id:"s3", title:"Necessidades", fields:[
    { id:"ambientes", label:"Ambientes necessários", type:"multi", options:["Sala de estar","Sala de jantar","Cozinha integrada","Home office","Suíte master","Quartos","Área gourmet","Piscina","Academia","Closet"] },
    { id:"area", label:"Área aproximada (m²)", type:"number", placeholder:"Ex: 250" },
    { id:"prioridades", label:"Ambientes prioritários", type:"textarea", placeholder:"O que merece mais atenção e investimento?" },
  ]},
  { id:"s4", title:"Orçamento & Prazo", fields:[
    { id:"budget_range", label:"Investimento estimado", type:"select", options:["Até R$ 50k","R$ 50k–R$ 100k","R$ 100k–R$ 200k","R$ 200k–R$ 500k","Acima de R$ 500k","Prefiro não informar"] },
    { id:"prazo_projeto", label:"Prazo para entrega do projeto", type:"date" },
    { id:"data_especial", label:"Há alguma data especial?", type:"textarea", placeholder:"Ex: inauguração prevista para dezembro..." },
  ]},
  { id:"s5", title:"Considerações Finais", fields:[
    { id:"nao_quero", label:"O que NUNCA pode estar no projeto?", type:"textarea", placeholder:"Cores, materiais, elementos que você definitivamente não quer..." },
    { id:"expectativas", label:"Como prefere se comunicar com a equipe?", type:"multi", options:["WhatsApp","E-mail","Reuniões presenciais","Videochamadas","Portal online"] },
    { id:"obs", label:"Observações adicionais", type:"textarea", placeholder:"Qualquer outra informação relevante..." },
  ]},
];

// ── Arc ───────────────────────────────────────────────────────────────────────
function Arc({ value, size=110 }: { value: number; size?: number }) {
  const r=42, cx=size/2, cy=size/2, circ=2*Math.PI*r;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="#EDE9FE" strokeWidth="7"/>
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="#7C3AED" strokeWidth="7"
        strokeDasharray={`${(value/100)*circ} ${circ}`} strokeLinecap="round"
        style={{transition:"stroke-dasharray 1s ease"}}/>
    </svg>
  );
}

function fileTypeIcon(mime?: string) {
  if (mime?.startsWith("image/")) return <ImageIcon size={16} className="text-blue-500"/>;
  return <FileIcon size={16} className="text-violet-500"/>;
}

// ── Approval Modal ────────────────────────────────────────────────────────────
function ApprovalModal({ stage, clientName, token, onDone, onClose }: {
  stage: Stage; clientName: string; token: string;
  onDone: (id: string, action: "approve"|"reject") => void;
  onClose: () => void;
}) {
  const [action, setAction] = useState<"approve"|"reject"|null>(null);
  const [feedback, setFeedback] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const submit = async () => {
    if (!action) return;
    if (action === "reject" && !feedback.trim()) { setError("Por favor descreva as alterações necessárias."); return; }
    setLoading(true); setError("");
    try {
      const res = await fetch(`/api/client-portal/${token}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stageId: stage.id, action, feedback: feedback.trim(), clientName }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      onDone(stage.id, action);
    } catch(e: unknown) { setError(e instanceof Error ? e.message : "Não foi possível registrar sua decisão."); }
    finally { setLoading(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="max-h-[92dvh] w-full max-w-lg overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-2xl">
        <div className="border-b border-violet-100 p-4 sm:p-6">
          <h3 className="font-bold text-violet-900 text-lg">Revisar: {stage.name}</h3>
          <p className="text-slate-500 text-sm mt-1">Analise os entregáveis e registre sua decisão</p>
        </div>
        <div className="max-h-[calc(92dvh-11rem)] space-y-4 overflow-y-auto p-4 sm:max-h-[70vh] sm:p-6">
          {/* Files */}
          {stage.files.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Arquivos desta etapa</p>
              <div className="space-y-2">
                {stage.files.map(f => (
                  <a key={f.id} href={f.url} target="_blank" rel="noreferrer"
                    className="flex items-center gap-3 p-3 bg-violet-50 rounded-xl hover:bg-violet-100 transition-all group">
                    {fileTypeIcon(f.mimeType)}
                    <span className="text-sm text-slate-700 flex-1">{f.name}</span>
                    <Download size={13} className="text-violet-400 group-hover:text-violet-600"/>
                  </a>
                ))}
              </div>
            </div>
          )}

          {/* Deliverables */}
          {stage.deliverables.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Entregáveis</p>
              <div className="space-y-2">
                {stage.deliverables.map(d => (
                  <div key={d.id} className="flex items-center gap-3 p-3 bg-slate-50 rounded-xl">
                    <CheckCircle2 size={14} className={d.done?"text-green-500":"text-slate-300"}/>
                    <span className="text-sm text-slate-700 flex-1">{d.name}</span>
                    {d.fileUrl && <a href={d.fileUrl} target="_blank" rel="noreferrer" className="text-xs text-violet-500 font-medium flex items-center gap-1"><Download size={11}/>Ver</a>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Decision */}
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Sua decisão *</p>
            <div className="grid grid-cols-2 gap-3">
              <button onClick={()=>setAction("approve")} className={`flex min-h-24 flex-col items-center justify-center gap-2 rounded-xl border-2 p-3 text-sm font-semibold transition-all sm:p-4 ${action==="approve"?"border-green-500 bg-green-50 text-green-700":"border-slate-200 text-slate-500 hover:border-green-300"}`}>
                <ThumbsUp size={22} className={action==="approve"?"text-green-600":"text-slate-300"}/>
                Aprovar etapa
              </button>
              <button onClick={()=>setAction("reject")} className={`flex min-h-24 flex-col items-center justify-center gap-2 rounded-xl border-2 p-3 text-sm font-semibold transition-all sm:p-4 ${action==="reject"?"border-red-400 bg-red-50 text-red-600":"border-slate-200 text-slate-500 hover:border-red-300"}`}>
                <ThumbsDown size={22} className={action==="reject"?"text-red-500":"text-slate-300"}/>
                Solicitar alterações
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-2">
              {action==="reject"?"Descreva as alterações necessárias *":"Comentários (opcional)"}
            </label>
            <textarea value={feedback} onChange={e=>setFeedback(e.target.value)} rows={3}
              placeholder={action==="reject"?"Ex: Gostaria de alterar as cores da sala e reposicionar a cozinha...":"Alguma observação sobre esta etapa?"}
              className="w-full resize-none rounded-xl border border-violet-200 px-4 py-3 text-base placeholder-slate-300 focus:outline-none focus:ring-2 focus:ring-violet-400 sm:text-sm"/>
          </div>
          {error && <p className="text-red-600 text-sm bg-red-50 border border-red-200 rounded-xl px-3 py-2">{error}</p>}
        </div>
        <div className="flex gap-3 border-t border-violet-100 bg-white p-4 sm:border-0 sm:p-6 sm:pt-0">
          <button onClick={onClose} className="min-h-12 flex-1 rounded-xl border border-slate-200 text-sm font-semibold text-slate-500 hover:bg-slate-50">Cancelar</button>
          <button onClick={submit} disabled={!action||loading}
            className={`flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl px-2 text-sm font-semibold text-white disabled:opacity-40 ${action==="approve"?"bg-green-600 hover:bg-green-700":"bg-violet-600 hover:bg-violet-700"}`}>
            {loading?<><Loader2 size={14} className="animate-spin"/>Enviando...</>:
             action==="approve"?<><CheckCircle2 size={14}/>Confirmar aprovação</>:
             action==="reject"?<><XCircle size={14}/>Solicitar alterações</>:"Selecione uma opção"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Briefing Form ─────────────────────────────────────────────────────────────
function BriefingForm({ token, clientName, existingData, onSaved }: {
  token: string; clientName: string; existingData: Record<string, BriefingValue> | null; onSaved: (data: Record<string, BriefingValue>) => void;
}) {
  const [step, setStep] = useState(0);
  const [formData, setFormData] = useState<Record<string, BriefingValue>>(existingData ?? {});
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  const section = BRIEFING_SECTIONS[step];
  const total = BRIEFING_SECTIONS.length;

  const set = (key: string, val: BriefingValue) => setFormData(p => ({ ...p, [key]: val }));
  const toggleMulti = (key: string, opt: string) => {
    const cur = formData[key] as string[] ?? [];
    set(key, cur.includes(opt) ? cur.filter(v=>v!==opt) : [...cur, opt]);
  };

  const save = async (final = false) => {
    setSaving(true); setError("");
    try {
      const res = await fetch(`/api/client-portal/${token}/briefing`, {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data: { ...formData, clientName, submittedAt: new Date().toISOString() } }),
      });
      if (!res.ok) { const d = await res.json(); throw new Error(d.error); }
      if (final) { setSaved(true); onSaved(formData); }
    } catch(e: unknown) { setError(e instanceof Error ? e.message : "Não foi possível salvar o briefing."); }
    finally { setSaving(false); }
  };

  const next = async () => {
    await save(false);
    if (step < total - 1) setStep(s => s+1);
  };

  const finish = async () => { await save(true); };

  if (saved) return (
    <div className="text-center py-12">
      <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
        <CheckCircle2 size={28} className="text-green-600"/>
      </div>
      <h3 className="text-xl font-bold text-violet-900 mb-2">Briefing enviado!</h3>
      <p className="text-slate-500 text-sm">A equipe recebeu suas informações e entrará em contato em breve.</p>
    </div>
  );

  return (
    <div>
      {/* Step indicator */}
      <div className="flex items-center gap-1 mb-6">
        {BRIEFING_SECTIONS.map((s, i) => (
          <div key={s.id} className={`flex-1 h-1.5 rounded-full transition-all ${i <= step ? "bg-violet-600" : "bg-violet-100"}`}/>
        ))}
      </div>

      <h3 className="font-bold text-violet-900 text-lg mb-5">{section.title}</h3>

      <div className="space-y-5">
        {section.fields.map(field => (
          <div key={field.id}>
            <label className="block text-sm font-semibold text-slate-700 mb-2">{field.label}</label>

            {field.type === "text" && (
              <input value={formData[field.id] ?? ""} onChange={e=>set(field.id,e.target.value)}
                placeholder={field.placeholder}
                className="min-h-12 w-full rounded-xl border border-violet-200 px-4 text-base placeholder-slate-300 focus:outline-none focus:ring-2 focus:ring-violet-400 sm:text-sm"/>
            )}
            {field.type === "number" && (
              <input type="number" value={formData[field.id] ?? ""} onChange={e=>set(field.id,e.target.value)}
                placeholder={field.placeholder}
                className="min-h-12 w-full rounded-xl border border-violet-200 px-4 text-base placeholder-slate-300 focus:outline-none focus:ring-2 focus:ring-violet-400 sm:text-sm"/>
            )}
            {field.type === "date" && (
              <input type="date" value={formData[field.id] ?? ""} onChange={e=>set(field.id,e.target.value)}
                className="min-h-12 w-full rounded-xl border border-violet-200 px-4 text-base focus:outline-none focus:ring-2 focus:ring-violet-400 sm:text-sm"/>
            )}
            {field.type === "textarea" && (
              <textarea value={formData[field.id] ?? ""} onChange={e=>set(field.id,e.target.value)}
                placeholder={field.placeholder} rows={3}
                className="w-full resize-none rounded-xl border border-violet-200 px-4 py-3 text-base placeholder-slate-300 focus:outline-none focus:ring-2 focus:ring-violet-400 sm:text-sm"/>
            )}
            {field.type === "select" && (
              <div className="relative">
                <select value={formData[field.id] ?? ""} onChange={e=>set(field.id,e.target.value)}
                  className="min-h-12 w-full appearance-none rounded-xl border border-violet-200 bg-white px-4 text-base focus:outline-none focus:ring-2 focus:ring-violet-400 sm:text-sm">
                  <option value="">Selecione...</option>
                  {field.options?.map(o => <option key={o}>{o}</option>)}
                </select>
              </div>
            )}
            {field.type === "multi" && (
              <div className="flex flex-wrap gap-2">
                {field.options?.map(opt => {
                  const selected = (formData[field.id] as string[] ?? []).includes(opt);
                  return (
                    <button key={opt} onClick={() => toggleMulti(field.id, opt)}
                      className={`min-h-10 rounded-xl border px-3 py-1.5 text-sm font-medium transition-all ${selected?"bg-violet-600 text-white border-violet-600":"bg-white text-slate-600 border-violet-200 hover:border-violet-400"}`}>
                      {selected && <CheckCircle2 size={11} className="inline mr-1"/>}{opt}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        ))}
      </div>

      {error && <p className="text-red-600 text-sm bg-red-50 border border-red-200 rounded-xl px-3 py-2 mt-4">{error}</p>}

      <div className="mt-8 grid grid-cols-[1fr_auto_1fr] items-center gap-2 border-t border-violet-100 pt-5">
        <button onClick={() => setStep(s=>Math.max(0,s-1))} disabled={step===0}
          className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-violet-200 px-3 text-sm font-semibold text-slate-500 hover:bg-violet-50 disabled:opacity-40">
          <ChevronLeft size={15}/> Anterior
        </button>
        <span className="text-xs text-slate-400">{step+1} de {total}</span>
        {step < total-1 ? (
          <button onClick={next} disabled={saving}
            className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-violet-600 px-3 text-sm font-semibold text-white hover:bg-violet-700 disabled:opacity-50">
            {saving?<Loader2 size={14} className="animate-spin"/>:<>Próximo<ChevronRight size={15}/></>}
          </button>
        ) : (
          <button onClick={finish} disabled={saving}
            className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-green-600 px-3 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-50">
            {saving?<Loader2 size={14} className="animate-spin"/>:<><CheckCircle2 size={14}/>Enviar briefing</>}
          </button>
        )}
      </div>
    </div>
  );
}

// ── Chat ──────────────────────────────────────────────────────────────────────
function PortalChat({ token, clientName }: { token: string; clientName: string }) {
  const [messages, setMessages] = useState<Comment[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const bottomRef = useRef<HTMLDivElement>(null);
  const pollRef = useRef<number | null>(null);

  const fetchMessages = useCallback(async () => {
    const res = await fetch(`/api/client-portal/${token}/messages`);
    if (res.ok) {
      const data = await res.json();
      setMessages(data.messages ?? []);
    }
    setLoading(false);
  }, [token]);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => void fetchMessages());
    pollRef.current = window.setInterval(() => void fetchMessages(), 4000);
    return () => {
      window.cancelAnimationFrame(frame);
      if (pollRef.current) window.clearInterval(pollRef.current);
    };
  }, [fetchMessages]);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages.length]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || sending) return;
    setSending(true);
    try {
      const res = await fetch(`/api/client-portal/${token}/messages`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: text.trim(), clientName }),
      });
      if (res.ok) {
        const msg = await res.json();
        setMessages(p => [...p, msg]);
        setText("");
      }
    } finally { setSending(false); }
  };

  return (
    <div className="flex h-[min(58dvh,430px)] min-h-[340px] flex-col sm:h-[430px]">
      <div className="flex-1 overflow-y-auto px-1 py-2 space-y-3">
        {loading ? (
          <div className="flex justify-center py-8"><Loader2 size={18} className="animate-spin text-violet-300"/></div>
        ) : messages.length === 0 ? (
          <div className="text-center py-8 text-xs text-slate-400">
            <MessageSquare size={28} className="mx-auto mb-2 text-violet-200"/>
            Envie uma mensagem para a equipe
          </div>
        ) : (
          messages.map(msg => {
            const isMe = msg.user.role === "CLIENTE";
            return (
              <div key={msg.id} className={`flex gap-2 ${isMe?"flex-row-reverse":""}`}>
                <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 ${isMe?"bg-violet-600 text-white":"bg-slate-200 text-slate-600"}`}>
                  {(isMe ? clientName : msg.user.name).slice(0,2).toUpperCase()}
                </div>
                <div className={`max-w-[78%] flex flex-col ${isMe?"items-end":"items-start"}`}>
                  <div className={`px-3.5 py-2.5 rounded-2xl text-sm break-words ${isMe?"bg-violet-600 text-white rounded-tr-sm":"bg-white border border-violet-100 text-slate-700 rounded-tl-sm shadow-sm"}`}>
                    {msg.content}
                  </div>
                  <span className="text-xs text-slate-400 mt-1">
                    {isMe?"Você":"Equipe"} · {new Date(msg.createdAt).toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"})}
                  </span>
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef}/>
      </div>
      <form onSubmit={send} className="mt-2 flex gap-2 border-t border-violet-100 pt-3">
        <input value={text} onChange={e=>setText(e.target.value)}
          placeholder="Escreva para a equipe..." disabled={sending}
          className="min-h-12 min-w-0 flex-1 rounded-xl border border-violet-200 px-3 text-base focus:outline-none focus:ring-2 focus:ring-violet-400 sm:text-sm"/>
        <button type="submit" disabled={!text.trim()||sending}
          className="flex h-12 w-12 flex-none items-center justify-center rounded-xl bg-violet-600 text-white hover:bg-violet-700 disabled:bg-violet-300">
          {sending?<Loader2 size={14} className="animate-spin"/>:<Send size={14}/>}
        </button>
      </form>
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────
function FileReviewActions({ file, token, onReviewed }: { file: StageFile; token: string; onReviewed: (id: string, status: NonNullable<StageFile["approvalStatus"]>, feedback: string) => void }) {
  const [feedback, setFeedback] = useState("");
  const [requestingChanges, setRequestingChanges] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const submit = async (action: "approve" | "requestChanges") => {
    if (action === "requestChanges" && !feedback.trim()) { setError("Descreva os ajustes desejados."); return; }
    setSaving(true); setError("");
    try {
      const response = await fetch(`/api/client-portal/${token}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fileId: file.id, action, feedback: feedback.trim() || undefined }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Não foi possível registrar sua decisão.");
      onReviewed(file.id, result.approvalStatus, result.clientFeedback ?? "");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Não foi possível registrar sua decisão."); }
    finally { setSaving(false); }
  };
  if (file.approvalStatus === "APPROVED") return <span className="text-xs text-green-700 font-semibold">Arquivo aprovado</span>;
  if (file.approvalStatus === "CHANGES_REQUESTED") return <span className="text-xs text-amber-700 font-semibold">Ajustes enviados</span>;
  return <div className="mt-3"><div className="grid grid-cols-2 gap-2"><button onClick={() => submit("approve")} disabled={saving} className="min-h-10 rounded-lg border border-green-200 px-2 text-xs font-semibold text-green-700 hover:bg-green-50">Aprovar arquivo</button><button onClick={() => setRequestingChanges((value) => !value)} disabled={saving} className="min-h-10 rounded-lg border border-amber-200 px-2 text-xs font-semibold text-amber-700 hover:bg-amber-50">Pedir ajustes</button></div>{requestingChanges && <div className="mt-2"><textarea value={feedback} onChange={(event) => setFeedback(event.target.value)} rows={2} placeholder="Quais ajustes você precisa?" className="w-full rounded-lg border border-violet-200 p-2 text-base sm:text-xs" /><button onClick={() => submit("requestChanges")} disabled={saving} className="mt-1 min-h-10 rounded-lg bg-amber-500 px-3 text-xs font-semibold text-white">Enviar solicitação</button></div>}{error && <p className="mt-1 text-xs text-red-600">{error}</p>}</div>;
}

function ChangeApprovalCard({ change, token, onDecided }: { change: ChangeRequest; token: string; onDecided: (id: string, status: ChangeRequest["status"], feedback: string) => void }) {
  const [feedback, setFeedback] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const total = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(change.impactAmount);

  const decide = async (action: "approve" | "reject") => {
    if (action === "reject" && !feedback.trim()) { setError("Informe o motivo para recusar a alteração."); return; }
    setSaving(true); setError("");
    try {
      const response = await fetch(`/api/client-portal/${token}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ changeRequestId: change.id, action, feedback: feedback.trim() || undefined }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Não foi possível registrar sua decisão.");
      onDecided(change.id, result.status, result.clientFeedback ?? "");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Não foi possível registrar sua decisão."); }
    finally { setSaving(false); }
  };

  return <article className="rounded-2xl border-2 border-amber-300 bg-white p-4 sm:p-5"><div className="flex items-center gap-2 text-amber-800"><AlertCircle size={17} /><span className="text-sm font-bold">Alteração de escopo para sua decisão</span></div><h3 className="mt-3 font-bold text-violet-900">{change.title}</h3><p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">{change.description}</p><div className="mt-4 grid grid-cols-3 gap-2 text-center"><div className="rounded-xl bg-violet-50 p-2"><p className="text-lg font-bold text-violet-800">+{change.impactHours}h</p><p className="text-[10px] text-slate-500">horas</p></div><div className="rounded-xl bg-violet-50 p-2"><p className="text-lg font-bold text-violet-800">+{change.impactDays}</p><p className="text-[10px] text-slate-500">dias</p></div><div className="min-w-0 rounded-xl bg-violet-50 p-2"><p className="truncate text-xs font-bold text-violet-800 sm:text-sm">{total}</p><p className="text-[10px] text-slate-500">adicional</p></div></div><label className="mt-4 block text-xs font-semibold text-slate-600">Comentário <span className="block font-normal text-slate-400 sm:inline">(obrigatório se recusar)</span><textarea value={feedback} onChange={(event) => setFeedback(event.target.value)} rows={2} placeholder="Confirme ou explique o que gostaria de ajustar." className="mt-1.5 w-full resize-none rounded-xl border border-violet-200 px-3 py-2 text-base outline-none focus:ring-2 focus:ring-violet-400 sm:text-sm" /></label>{error && <p className="mt-2 text-xs text-red-600">{error}</p>}<div className="mt-4 grid grid-cols-2 gap-3"><button onClick={() => decide("reject")} disabled={saving} className="min-h-12 rounded-xl border border-red-200 px-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">Recusar</button><button onClick={() => decide("approve")} disabled={saving} className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-green-600 px-2 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-50">{saving && <Loader2 size={14} className="animate-spin" />}Aprovar alteração</button></div></article>;
}

export default function ClientPortalPage() {
  const { token } = useParams<{ token: string }>();
  const [project, setProject] = useState<Project|null>(null);
  const [studio, setStudio] = useState<Studio|null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [clientName, setClientName] = useState("");
  const [nameConfirmed, setNameConfirmed] = useState(false);
  const [activeStage, setActiveStage] = useState<Stage|null>(null);
  const [approvingStage, setApprovingStage] = useState<Stage|null>(null);
  const [mainTab, setMainTab] = useState<"projeto"|"briefing"|"chat">("projeto");

  const load = useCallback(() => {
    fetch(`/api/client-portal/${token}`)
      .then(r=>r.json())
      .then(data => {
        if (data.error) { setError(data.error); return; }
        setProject(data.project); setStudio(data.studio);
        const first = data.project.stages?.find((s:Stage)=>s.status==="APROVACAO"||s.status==="EM_ANDAMENTO") ?? data.project.stages?.[0];
        if (first) setActiveStage((current) => current ?? first);
        // Switch to briefing tab if not filled yet
        if (!data.project.hasBriefing) setMainTab("briefing");
      })
      .catch(()=>setError("Não foi possível carregar"))
      .finally(()=>setLoading(false));
  }, [token]);

  useEffect(() => { load(); }, [load]);

  const handleApproval = (stageId: string, action: "approve"|"reject") => {
    setApprovingStage(null);
    setProject(p => p ? {
      ...p,
      stages: p.stages.map(s => s.id===stageId ? {...s, status: action==="approve"?"APROVADO":"REPROVADO"} : s),
    } : p);
    if (activeStage?.id === stageId) {
      setActiveStage(prev => prev ? {...prev, status: action==="approve"?"APROVADO":"REPROVADO"} : prev);
    }
  };

  const handleChangeDecision = (changeId: string, status: ChangeRequest["status"], feedback: string) => {
    setProject((current) => current ? {
      ...current,
      changeRequests: current.changeRequests.map((change) => change.id === changeId ? { ...change, status, clientFeedback: feedback } : change),
    } : current);
  };

  const handleFileReview = (fileId: string, approvalStatus: NonNullable<StageFile["approvalStatus"]>, clientFeedback: string) => {
    const updateFile = (file: StageFile) => file.id === fileId
      ? { ...file, approvalStatus, clientFeedback, reviewedAt: new Date().toISOString() }
      : file;
    setProject((current) => current ? {
      ...current,
      stages: current.stages.map((stage) => ({ ...stage, files: stage.files.map(updateFile) })),
    } : current);
    setActiveStage((current) => current ? { ...current, files: current.files.map(updateFile) } : current);
  };

  // ── Name gate ──────────────────────────────────────────────────────────────
  if (!nameConfirmed && !loading && !error) return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-violet-50 to-white p-4 sm:p-6">
      <div className="w-full max-w-sm rounded-3xl border border-violet-100 bg-white p-6 text-center shadow-xl sm:p-8">
        <BrandLogo size={56} className="mx-auto mb-5 h-14 w-14" />
        <h1 className="text-xl font-bold text-violet-900 mb-2">Portal do Cliente</h1>
        <p className="text-slate-500 text-sm mb-6">{studio?.name ?? "Seu escritório"} compartilhou o andamento do seu projeto.</p>
        <input value={clientName} onChange={e=>setClientName(e.target.value)}
          placeholder="Seu nome completo"
          onKeyDown={e=>e.key==="Enter"&&clientName.trim()&&setNameConfirmed(true)}
          className="mb-4 min-h-12 w-full rounded-xl border border-violet-200 px-4 text-center text-base text-slate-700 placeholder-slate-300 focus:outline-none focus:ring-2 focus:ring-violet-400 sm:text-sm"/>
        <button onClick={()=>setNameConfirmed(true)} disabled={!clientName.trim()}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-violet-600 text-sm font-semibold text-white hover:bg-violet-700 disabled:bg-violet-300">
          <ArrowRight size={15}/> Acessar meu projeto
        </button>
        <p className="text-xs text-slate-400 mt-4 flex items-center justify-center gap-1"><Lock size={11}/>Link privado e exclusivo</p>
      </div>
    </div>
  );

  if (loading) return <div className="min-h-screen bg-violet-50 flex items-center justify-center"><Loader2 size={28} className="animate-spin text-violet-400"/></div>;
  if (error) return (
    <div className="min-h-screen bg-violet-50 flex items-center justify-center p-6">
      <div className="bg-white rounded-2xl p-8 max-w-sm text-center shadow-lg border border-red-100">
        <XCircle size={40} className="text-red-400 mx-auto mb-4"/>
        <h2 className="font-bold text-slate-800 mb-2">Link inválido</h2>
        <p className="text-slate-500 text-sm">{error}</p>
        <p className="text-xs text-slate-400 mt-3">Solicite um novo link ao seu arquiteto.</p>
      </div>
    </div>
  );
  if (!project) return null;

  const pendingStages = project.stages.filter(s=>s.status==="APROVACAO");
  const pendingChanges = project.changeRequests.filter((change) => change.status === "PENDING");
  const approvedCount = project.stages.filter(s=>s.status==="APROVADO").length;

  return (
    <div className="min-h-screen bg-slate-50">
      {approvingStage && (
        <ApprovalModal stage={approvingStage} clientName={clientName} token={token}
          onDone={handleApproval} onClose={()=>setApprovingStage(null)}/>
      )}

      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-violet-100 bg-white/95 backdrop-blur-lg">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4 sm:px-5">
          <div className="flex items-center gap-3">
            <BrandLogo size={32} className="h-8 w-8" />
            <div>
              <p className="text-xs text-slate-400 leading-none">Portal do Cliente</p>
              <p className="text-sm font-bold text-violet-900 leading-tight">{studio?.name}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button onClick={load} aria-label="Atualizar portal" className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-400 hover:bg-violet-50 hover:text-violet-500"><RefreshCw size={15}/></button>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-violet-100 flex items-center justify-center text-xs font-bold text-violet-700">{clientName.slice(0,2).toUpperCase()}</div>
              <span className="text-sm font-medium text-slate-700 hidden sm:block">{clientName}</span>
            </div>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-5xl space-y-4 px-4 py-4 sm:space-y-5 sm:px-5 sm:py-6">

        {/* Approval banner */}
        {pendingStages.length > 0 && (
          <div className="rounded-2xl border-2 border-amber-300 bg-amber-50 p-4 sm:p-5">
            <div className="flex flex-col items-stretch justify-between gap-4 sm:flex-row sm:items-start">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <AlertCircle size={18} className="text-amber-600"/>
                  <span className="font-bold text-amber-800">{pendingStages.length===1?"Uma etapa aguarda sua aprovação":`${pendingStages.length} etapas aguardam aprovação`}</span>
                </div>
                <p className="text-sm text-amber-700">{pendingStages.map(s=>s.name).join(", ")}</p>
              </div>
              <button onClick={()=>{setActiveStage(pendingStages[0]);setApprovingStage(pendingStages[0]);setMainTab("projeto");}}
                className="flex min-h-12 flex-shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-amber-500 px-4 text-sm font-bold text-white hover:bg-amber-600">
                Revisar agora <ArrowRight size={14}/>
              </button>
            </div>
          </div>
        )}

        {pendingChanges.length > 0 && (
          <div className="grid gap-4">
            {pendingChanges.map((change) => <ChangeApprovalCard key={change.id} change={change} token={token} onDecided={handleChangeDecision} />)}
          </div>
        )}

        {/* Briefing banner */}
        {!project.hasBriefing && (
          <div className="rounded-2xl border-2 border-violet-200 bg-violet-50 p-4 sm:p-5">
            <div className="flex flex-col items-stretch justify-between gap-4 sm:flex-row sm:items-start">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <FileText size={16} className="text-violet-600"/>
                  <span className="font-bold text-violet-800">Preencha o briefing do projeto</span>
                </div>
                <p className="text-sm text-violet-600">Suas preferências ajudam a equipe a criar o projeto ideal para você.</p>
              </div>
              <button onClick={()=>setMainTab("briefing")}
                className="flex min-h-12 flex-shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-violet-600 px-4 text-sm font-bold text-white hover:bg-violet-700">
                Preencher <ArrowRight size={14}/>
              </button>
            </div>
          </div>
        )}

        {/* Hero */}
        <div className="rounded-2xl border border-violet-100 bg-white p-4 sm:p-6">
          <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start sm:gap-5">
            <div className="relative flex-shrink-0">
              <Arc value={project.progress}/>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-2xl font-black text-violet-900">{project.progress}%</span>
                <span className="text-xs text-slate-400">concluído</span>
              </div>
            </div>
            <div className="min-w-0 flex-1 text-center sm:text-left">
              <div className="mb-1 flex flex-col items-center gap-2 sm:flex-row">
                <h1 className="break-words font-display text-xl font-bold text-violet-900">{project.name}</h1>
                <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-violet-100 text-violet-700">
                  {PS[project.status]??project.status}
                </span>
              </div>
              {project.description && <p className="text-sm text-slate-500 mb-3">{project.description}</p>}
              <div className="mb-4 flex flex-wrap justify-center gap-3 text-xs text-slate-500 sm:justify-start sm:gap-4">
                {project.address && <span className="flex items-center gap-1.5"><MapPin size={12} className="text-violet-400"/>{project.address}</span>}
                {project.area && <span className="flex items-center gap-1.5"><FileText size={12} className="text-violet-400"/>{project.area}m²</span>}
                {project.endDate && <span className="flex items-center gap-1.5"><Calendar size={12} className="text-violet-400"/>Previsão: {new Date(project.endDate).toLocaleDateString("pt-BR",{month:"short",year:"numeric"})}</span>}
              </div>
              <div className="grid grid-cols-3 gap-2 rounded-xl bg-violet-50 p-3 sm:flex sm:gap-5 sm:bg-transparent sm:p-0">
                <div className="text-center"><p className="text-lg font-black text-green-600">{approvedCount}</p><p className="text-[10px] text-slate-400 sm:text-xs">aprovadas</p></div>
                <div className="text-center"><p className="text-lg font-black text-amber-500">{pendingStages.length}</p><p className="text-[10px] text-slate-400 sm:text-xs">p/ aprovar</p></div>
                <div className="text-center"><p className="text-lg font-black text-slate-400">{project.stages.filter(s=>s.status==="PENDENTE").length}</p><p className="text-[10px] text-slate-400 sm:text-xs">a iniciar</p></div>
              </div>
            </div>
          </div>
        </div>

        {/* Main tabs */}
        <div className="sticky top-[4.5rem] z-30 flex items-center gap-1 rounded-2xl border border-violet-100 bg-white/95 p-1 shadow-sm backdrop-blur-lg sm:static sm:shadow-none">
          {([
            { id:"projeto", label:"Etapas" },
            { id:"briefing", label:"Briefing", badge: !project.hasBriefing },
            { id:"chat", label:"Mensagens" },
          ] as const).map(t => (
            <button key={t.id} onClick={()=>setMainTab(t.id)}
              className={`relative flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl px-1 text-xs font-semibold transition-all sm:text-sm ${mainTab===t.id?"bg-violet-600 text-white shadow-sm":"text-slate-500 hover:text-slate-700"}`}>
              {t.label}
              {"badge" in t && t.badge && <span className="h-2 w-2 flex-shrink-0 rounded-full bg-amber-400"/>}
            </button>
          ))}
        </div>

        {/* ── PROJETO ── */}
        {mainTab==="projeto" && (
          <div className="grid gap-4 md:grid-cols-3 md:gap-5">
            {/* Timeline */}
            <div className="overflow-hidden rounded-2xl border border-violet-100 bg-white p-4 sm:p-5">
              <h2 className="font-bold text-violet-900 text-sm mb-4">Linha do Tempo</h2>
              <div className="scrollbar-hide -mx-1 flex gap-2 overflow-x-auto px-1 pb-1 md:mx-0 md:block md:space-y-1 md:overflow-visible md:px-0 md:pb-0">
                {project.stages.map((s,i) => {
                  const cfg = SS[s.status];
                  const Icon = cfg.icon;
                  const isLast = i===project.stages.length-1;
                  const isActive = s.id===activeStage?.id;
                  return (
                    <div key={s.id} className="flex min-w-[9.5rem] gap-3 rounded-xl border border-violet-100 p-3 md:min-w-0 md:rounded-none md:border-0 md:p-0">
                      <div className="flex flex-col items-center">
                        <button onClick={()=>setActiveStage(s)}
                          className={`w-8 h-8 rounded-full flex items-center justify-center transition-all flex-shrink-0 ${s.status==="APROVADO"?"bg-green-500":s.status==="APROVACAO"?"bg-amber-400 animate-pulse":isActive?"bg-violet-600":"bg-white border-2 border-violet-100"}`}>
                          <Icon size={14} className={s.status==="APROVADO"||s.status==="APROVACAO"||isActive?"text-white":cfg.color}/>
                        </button>
                        {!isLast && (
                          <div className={`mt-1 hidden h-8 w-0.5 rounded-full md:block ${s.status==="APROVADO"?"bg-green-200":"bg-violet-100"}`}/>
                        )}
                      </div>
                      <button onClick={()=>setActiveStage(s)} className={`min-w-0 flex-1 pb-0 text-left md:pb-6 ${isActive?"":"opacity-60 hover:opacity-90"}`}>
                        <p className={`text-sm font-semibold truncate ${isActive?"text-violet-700":"text-slate-700"}`}>{s.name}</p>
                        <span className={`text-xs font-medium ${cfg.color}`}>{cfg.label}</span>
                        {s.status==="EM_ANDAMENTO"&&s.progress>0&&(
                          <div className="h-1 bg-violet-100 rounded-full mt-1 overflow-hidden">
                            <div className="h-full bg-violet-400 rounded-full" style={{width:`${s.progress}%`}}/>
                          </div>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Stage detail */}
            <div className="md:col-span-2 space-y-4">
              {activeStage && (() => {
                const cfg = SS[activeStage.status];
                const Icon = cfg.icon;
                return (
                  <>
                    <div className={`rounded-2xl border-2 bg-white p-4 sm:p-5 ${cfg.border}`}>
                      <div className="mb-4 flex flex-col items-stretch justify-between gap-3 sm:flex-row sm:items-start">
                        <div>
                          <h2 className="font-bold text-violet-900 text-lg">{activeStage.name}</h2>
                          <div className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full font-semibold mt-1 ${cfg.bg} ${cfg.color}`}>
                            <Icon size={11}/>{cfg.label}
                          </div>
                        </div>
                        {activeStage.status==="APROVACAO" && (
                          <button onClick={()=>setApprovingStage(activeStage)}
                            className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 text-sm font-bold text-white hover:bg-amber-600">
                            <Star size={14}/> Revisar & aprovar
                          </button>
                        )}
                      </div>

                      {activeStage.description && <p className="text-sm text-slate-500 mb-4">{activeStage.description}</p>}

                      {(activeStage.startDate||activeStage.endDate) && (
                        <div className="mb-4 flex flex-col gap-2 text-xs text-slate-400 sm:flex-row sm:gap-4">
                          {activeStage.startDate && <span className="flex items-center gap-1"><Calendar size={11}/>Início: {new Date(activeStage.startDate).toLocaleDateString("pt-BR")}</span>}
                          {activeStage.endDate && <span className="flex items-center gap-1"><Clock size={11}/>Conclusão: {new Date(activeStage.endDate).toLocaleDateString("pt-BR")}</span>}
                        </div>
                      )}

                      {activeStage.status==="EM_ANDAMENTO" && (
                        <div className="mb-4">
                          <div className="flex justify-between text-xs text-slate-400 mb-1.5">
                            <span>Progresso</span><span className="font-semibold text-violet-600">{activeStage.progress}%</span>
                          </div>
                          <div className="h-2.5 bg-violet-50 rounded-full overflow-hidden">
                            <div className="h-full bg-violet-500 rounded-full" style={{width:`${activeStage.progress}%`}}/>
                          </div>
                        </div>
                      )}

                      {/* Files visible to client */}
                      {activeStage.files.length > 0 && (
                        <div className="mb-4">
                          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Arquivos</p>
                          <div className="space-y-2">
                            {activeStage.files.map((file) => (
                              <div key={file.id} className="p-3 bg-violet-50 rounded-xl">
                                <a href={file.url} target="_blank" rel="noreferrer" className="flex items-center gap-3 hover:bg-violet-100 group transition-all">
                                  {fileTypeIcon(file.mimeType)}
                                  <div className="flex-1 min-w-0">
                                    <p className="text-sm font-medium text-slate-700 truncate">{file.name}</p>
                                    <p className="text-xs text-slate-400">Versao {file.version ?? 1}{file.description ? ` · ${file.description}` : ""}</p>
                                  </div>
                                  <Download size={13} className="text-violet-400 group-hover:text-violet-600 flex-shrink-0"/>
                                </a>
                                <FileReviewActions file={file} token={token} onReviewed={handleFileReview} />
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Deliverables */}
                      {activeStage.deliverables.length > 0 && (
                        <div>
                          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Entregáveis</p>
                          <div className="space-y-2">
                            {activeStage.deliverables.map(d => (
                              <div key={d.id} className="flex items-center gap-3 p-3 rounded-xl bg-slate-50">
                                <div className={`w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 ${d.done?"bg-green-500":"bg-violet-200"}`}>
                                  <CheckCircle2 size={11} className="text-white"/>
                                </div>
                                <span className={`text-sm flex-1 ${d.done?"line-through text-slate-400":"text-slate-700"}`}>{d.name}</span>
                                {d.fileUrl && <a href={d.fileUrl} target="_blank" rel="noreferrer" className="text-xs text-violet-500 font-medium flex items-center gap-1"><Download size={11}/>Ver</a>}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {activeStage.status==="APROVADO" && (
                        <div className="mt-4 flex items-center gap-3 bg-green-50 border border-green-200 rounded-xl p-3">
                          <CheckCircle2 size={18} className="text-green-500"/>
                          <p className="text-sm text-green-700 font-medium">Você aprovou esta etapa!</p>
                        </div>
                      )}
                      {activeStage.status==="REPROVADO" && (
                        <div className="mt-4 flex items-center gap-3 bg-red-50 border border-red-200 rounded-xl p-3">
                          <XCircle size={18} className="text-red-500"/>
                          <p className="text-sm text-red-700 font-medium">Alterações solicitadas. A equipe está trabalhando.</p>
                        </div>
                      )}
                    </div>

                    {/* Comments on this stage */}
                    {activeStage.comments.length > 0 && (
                      <div className="rounded-2xl border border-violet-100 bg-white p-4 sm:p-5">
                        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">Comentários da equipe</p>
                        <div className="space-y-3">
                          {activeStage.comments.filter(c=>c.user.role!=="CLIENTE").map(c => (
                            <div key={c.id} className="flex gap-3">
                              <div className="w-7 h-7 rounded-full bg-violet-100 flex items-center justify-center text-xs font-bold text-violet-700">{c.user.name.slice(0,2).toUpperCase()}</div>
                              <div className="flex-1 bg-violet-50 rounded-xl p-3">
                                <div className="flex items-center justify-between mb-1">
                                  <span className="text-xs font-semibold text-violet-900">{c.user.name}</span>
                                  <span className="text-xs text-slate-400">{new Date(c.createdAt).toLocaleDateString("pt-BR")}</span>
                                </div>
                                <p className="text-sm text-slate-600">{c.content}</p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
          </div>
        )}

        {/* ── BRIEFING ── */}
        {mainTab==="briefing" && (
          <div className="rounded-2xl border border-violet-100 bg-white p-4 sm:p-6">
            {project.hasBriefing && project.briefingData ? (
              <div>
                <div className="flex items-center gap-2 mb-5">
                  <CheckCircle2 size={18} className="text-green-500"/>
                  <h2 className="font-bold text-violet-900">Briefing preenchido</h2>
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  {Object.entries(project.briefingData).filter(([k])=>k!=="clientName"&&k!=="submittedAt").map(([key, value]) => {
                    if (!value || (Array.isArray(value) && value.length===0)) return null;
                    const label = key.replace(/_/g," ").replace(/\b\w/g,l=>l.toUpperCase());
                    return (
                      <div key={key} className="bg-violet-50 rounded-xl p-3 border border-violet-100">
                        <p className="text-xs font-semibold text-slate-500 mb-1">{label}</p>
                        <p className="text-sm text-slate-700">{Array.isArray(value)?value.join(", "):String(value)}</p>
                      </div>
                    );
                  })}
                </div>
                <button onClick={()=>setProject(p=>p?{...p,hasBriefing:false}:p)} className="mt-4 text-xs text-violet-500 hover:text-violet-700 font-medium">
                  Editar briefing →
                </button>
              </div>
            ) : (
              <div>
                <div className="mb-6">
                  <h2 className="font-bold text-violet-900 text-lg">Formulário de Briefing</h2>
                  <p className="text-slate-500 text-sm mt-1">Suas respostas são fundamentais para o desenvolvimento do projeto.</p>
                </div>
                <BriefingForm
                  token={token}
                  clientName={clientName}
                  existingData={project.briefingData}
                  onSaved={(data) => {
                    setProject(p => p ? {...p, hasBriefing:true, briefingData:data} : p);
                    setMainTab("projeto");
                  }}
                />
              </div>
            )}
          </div>
        )}

        {/* ── CHAT ── */}
        {mainTab==="chat" && (
          <div className="rounded-2xl border border-violet-100 bg-white p-4 sm:p-5">
            <div className="flex items-center gap-2 mb-5">
              <MessageSquare size={16} className="text-violet-500"/>
              <div>
                <p className="font-bold text-violet-900 text-sm">Chat com a equipe</p>
                <p className="text-xs text-slate-400">A equipe do {studio?.name} responderá em breve</p>
              </div>
            </div>
            <PortalChat token={token} clientName={clientName}/>
          </div>
        )}

        <p className="text-center text-xs text-slate-400 pb-4 flex items-center justify-center gap-1.5">
          <Lock size={11}/> Portal privado gerenciado por <strong>{studio?.name}</strong> via Canonê
        </p>
      </div>
    </div>
  );
}
