"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Bot,
  BrainCircuit,
  Calculator,
  CheckCircle2,
  ClipboardCheck,
  FilePenLine,
  Loader2,
  MessageSquareText,
  Send,
  Sparkles,
  Target,
  TriangleAlert,
} from "lucide-react";
import { api, type Project } from "@/app/lib/api-client";

type Tool = "chat" | "analysis" | "stages" | "feedback";
type ChatMessage = { role: "user" | "assistant"; content: string };

interface AIEnvelope<T> {
  result?: T;
  error?: string;
  code?: string;
  model?: string;
}

interface AnalysisResult {
  summary: string;
  health: "green" | "yellow" | "red";
  risks: string[];
  opportunities: string[];
  recommendations: string[];
  estimatedCompletion: string;
}

interface StagesResult {
  deliverables: string[];
  estimatedHours: number;
  tips: string;
}

interface FeedbackResult {
  response: string;
  actionItems: string[];
  estimatedRevisionDays: number;
}

const TOOLS: Array<{
  id: Tool;
  label: string;
  description: string;
  icon: typeof Bot;
}> = [
  { id: "chat", label: "Assistente", description: "Tire dúvidas e planeje ações", icon: MessageSquareText },
  { id: "analysis", label: "Analisar projeto", description: "Riscos, saúde e prioridades", icon: BrainCircuit },
  { id: "stages", label: "Planejar etapa", description: "Entregáveis e horas estimadas", icon: ClipboardCheck },
  { id: "feedback", label: "Responder cliente", description: "Rascunho profissional e ações", icon: FilePenLine },
];

const STARTER_QUESTIONS = [
  "Como uso o Canonê para organizar um projeto do briefing à entrega?",
  "Quais são as próximas ações mais importantes deste projeto?",
  "Onde há risco de atraso ou estouro de orçamento?",
  "Prepare uma pauta objetiva para a próxima reunião com o cliente.",
];

async function requestAI<T>(body: Record<string, unknown>) {
  const response = await fetch("/api/ai", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await response.json() as AIEnvelope<T>;
  if (!response.ok || !data.result) {
    throw new Error(data.error || "Não foi possível concluir a solicitação de IA.");
  }
  return data;
}

function ResultList({ title, items, tone = "neutral" }: {
  title: string;
  items: string[];
  tone?: "neutral" | "warning" | "success";
}) {
  const styles = {
    neutral: "border-black/10 bg-white",
    warning: "border-amber-200 bg-amber-50",
    success: "border-emerald-200 bg-emerald-50",
  };
  return (
    <section className={`border p-4 ${styles[tone]}`}>
      <h3 className="font-display text-sm font-bold text-[#0f0f0f]">{title}</h3>
      {items.length > 0 ? (
        <ul className="mt-3 space-y-2">
          {items.map((item, index) => (
            <li key={`${item}-${index}`} className="flex gap-2 text-sm leading-6 text-[#514d48]">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 bg-[#FF4D00]" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-[#716b64]">Nenhum item identificado.</p>
      )}
    </section>
  );
}

export default function AIAssistant({ onNavigateToBudget }: { onNavigateToBudget: () => void }) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [tool, setTool] = useState<Tool>("chat");
  const [loading, setLoading] = useState(false);
  const [projectsLoading, setProjectsLoading] = useState(true);
  const [error, setError] = useState("");
  const [model, setModel] = useState("thinkingmachines/inkling");
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [stageName, setStageName] = useState("Projeto Executivo");
  const [stages, setStages] = useState<StagesResult | null>(null);
  const [feedback, setFeedback] = useState("");
  const [feedbackStage, setFeedbackStage] = useState("");
  const [feedbackResult, setFeedbackResult] = useState<FeedbackResult | null>(null);

  const selectedProject = useMemo(
    () => projects.find((project) => project.id === selectedProjectId) ?? null,
    [projects, selectedProjectId],
  );

  useEffect(() => {
    let active = true;
    api.projects.list()
      .then((result) => {
        if (!active) return;
        setProjects(result);
        setSelectedProjectId((current) => current || result[0]?.id || "");
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : "Erro ao carregar projetos.");
      })
      .finally(() => {
        if (active) setProjectsLoading(false);
      });
    return () => { active = false; };
  }, []);

  const run = async (task: () => Promise<void>) => {
    setLoading(true);
    setError("");
    try {
      await task();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Erro ao executar a IA.");
    } finally {
      setLoading(false);
    }
  };

  const sendMessage = async (suggestedMessage?: string) => {
    const content = (suggestedMessage ?? input).trim();
    if (!content || loading) return;
    const history = [...messages, { role: "user" as const, content }].slice(-12);
    setMessages(history);
    setInput("");
    await run(async () => {
      const response = await requestAI<{ message: string }>({
        action: "assistant_chat",
        projectId: selectedProjectId || undefined,
        context: { messages: history },
      });
      setMessages((current) => [
        ...current,
        { role: "assistant", content: response.result?.message ?? "" },
      ]);
      if (response.model) setModel(response.model);
    });
  };

  const analyzeProject = () => run(async () => {
    if (!selectedProjectId) throw new Error("Selecione um projeto para analisar.");
    const response = await requestAI<AnalysisResult>({
      action: "analyze_project",
      projectId: selectedProjectId,
    });
    setAnalysis(response.result ?? null);
    if (response.model) setModel(response.model);
  });

  const suggestStages = () => run(async () => {
    if (!stageName.trim()) throw new Error("Informe o nome da etapa.");
    const response = await requestAI<StagesResult>({
      action: "suggest_stages",
      projectId: selectedProjectId || undefined,
      context: {
        stageName: stageName.trim(),
        projectType: selectedProject?.type,
      },
    });
    setStages(response.result ?? null);
    if (response.model) setModel(response.model);
  });

  const draftFeedback = () => run(async () => {
    if (!feedback.trim()) throw new Error("Cole o feedback recebido do cliente.");
    const response = await requestAI<FeedbackResult>({
      action: "draft_feedback",
      projectId: selectedProjectId || undefined,
      context: {
        clientFeedback: feedback.trim(),
        stageName: feedbackStage.trim() || undefined,
      },
    });
    setFeedbackResult(response.result ?? null);
    if (response.model) setModel(response.model);
  });

  const health = analysis?.health === "green"
    ? { label: "Saudável", className: "bg-emerald-100 text-emerald-700", icon: CheckCircle2 }
    : analysis?.health === "yellow"
      ? { label: "Atenção", className: "bg-amber-100 text-amber-700", icon: TriangleAlert }
      : { label: "Crítico", className: "bg-red-100 text-red-700", icon: AlertCircle };
  const HealthIcon = health.icon;

  return (
    <div className="mx-auto max-w-7xl p-6">
      <header className="flex flex-col gap-4 border-b border-black/10 pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 font-mono-tech text-[10px] tracking-[.18em] text-[#FF4D00]">
            <Sparkles size={13} /> CANONÊ IA / ACESSO DE TESTE LIBERADO
          </div>
          <h1 className="font-display text-3xl font-bold text-[#0f0f0f]">Assistente de arquitetura</h1>
          <p className="mt-1 max-w-2xl text-sm text-[#625e58]">
            Analise projetos, planeje entregáveis, responda clientes e transforme dados do escritório em próximas ações.
          </p>
        </div>
        <div className="min-w-64">
          <label htmlFor="ai-project" className="mb-1 block text-xs font-bold text-[#514d48]">Projeto em contexto</label>
          <select
            id="ai-project"
            value={selectedProjectId}
            onChange={(event) => setSelectedProjectId(event.target.value)}
            disabled={projectsLoading}
            className="w-full border border-black/15 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#FF4D00] disabled:opacity-60"
          >
            <option value="">Sem projeto específico</option>
            {projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
          </select>
        </div>
      </header>

      {error ? (
        <div role="alert" className="mt-4 flex items-center gap-2 border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertCircle size={16} className="shrink-0" /> {error}
        </div>
      ) : null}

      <div className="mt-6 grid gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="space-y-2">
          {TOOLS.map((item) => {
            const Icon = item.icon;
            const active = tool === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTool(item.id)}
                className={`w-full border p-4 text-left transition-colors ${active ? "border-[#FF4D00] bg-[#0f0f0f] text-white" : "border-black/10 bg-white text-[#0f0f0f] hover:border-[#FF4D00]/50"}`}
              >
                <div className="flex items-start gap-3">
                  <Icon size={18} className={active ? "text-[#FF4D00]" : "text-[#625e58]"} />
                  <div>
                    <p className="text-sm font-bold">{item.label}</p>
                    <p className={`mt-0.5 text-xs ${active ? "text-white/55" : "text-[#716b64]"}`}>{item.description}</p>
                  </div>
                </div>
              </button>
            );
          })}

          <button
            type="button"
            onClick={onNavigateToBudget}
            className="w-full border border-[#FF4D00]/25 bg-[#fff8f4] p-4 text-left hover:border-[#FF4D00]"
          >
            <div className="flex items-center gap-3">
              <Calculator size={18} className="text-[#FF4D00]" />
              <div className="flex-1">
                <p className="text-sm font-bold text-[#0f0f0f]">Orçamento com IA</p>
                <p className="text-xs text-[#716b64]">Gerar proposta comercial</p>
              </div>
              <ArrowRight size={14} />
            </div>
          </button>

          <div className="border border-black/10 bg-white p-3">
            <p className="font-mono-tech text-[9px] tracking-wider text-[#716b64]">MODELO ATIVO</p>
            <p className="mt-1 break-all text-xs font-semibold text-[#0f0f0f]">{model}</p>
          </div>
        </aside>

        <main className="min-h-[620px] border border-black/10 bg-white">
          {tool === "chat" ? (
            <div className="flex min-h-[620px] flex-col">
              <div className="border-b border-black/10 px-5 py-4">
                <h2 className="font-display text-lg font-bold">Converse com o assistente</h2>
                <p className="text-xs text-[#716b64]">{selectedProject ? `Usando dados de ${selectedProject.name}` : "Perguntas gerais sobre a operação do escritório"}</p>
              </div>
              <div aria-live="polite" className="flex-1 space-y-4 overflow-y-auto p-5">
                {messages.length === 0 ? (
                  <div className="mx-auto max-w-xl py-12 text-center">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center bg-[#0f0f0f] text-[#FF4D00]"><Bot size={23} /></div>
                    <h3 className="mt-4 font-display text-xl font-bold">Como posso ajudar?</h3>
                    <p className="mt-1 text-sm text-[#716b64]">Escolha uma sugestão ou faça uma pergunta sobre o projeto.</p>
                    <div className="mt-5 grid gap-2 text-left">
                      {STARTER_QUESTIONS.map((question) => (
                        <button key={question} type="button" onClick={() => void sendMessage(question)} className="border border-black/10 px-4 py-3 text-sm text-[#514d48] hover:border-[#FF4D00] hover:bg-[#fff8f4]">
                          {question}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : messages.map((message, index) => (
                  <div key={`${message.role}-${index}`} className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}>
                    <div className={`max-w-[82%] px-4 py-3 text-sm leading-6 ${message.role === "user" ? "bg-[#0f0f0f] text-white" : "border border-black/10 bg-[#f5f3ef] text-[#292622]"}`}>
                      <p className="whitespace-pre-wrap">{message.content}</p>
                    </div>
                  </div>
                ))}
                {loading ? (
                  <div className="flex items-center gap-2 text-sm text-[#716b64]"><Loader2 size={15} className="animate-spin" /> Pensando…</div>
                ) : null}
              </div>
              <form
                onSubmit={(event) => { event.preventDefault(); void sendMessage(); }}
                className="border-t border-black/10 p-4"
              >
                <div className="flex gap-2">
                  <label htmlFor="ai-message" className="sr-only">Mensagem para o assistente</label>
                  <textarea
                    id="ai-message"
                    value={input}
                    onChange={(event) => setInput(event.target.value)}
                    rows={2}
                    maxLength={4_000}
                    placeholder="Pergunte sobre prazo, escopo, riscos, cliente ou operação…"
                    className="min-h-12 flex-1 resize-none border border-black/15 px-3 py-2.5 text-sm outline-none focus:border-[#FF4D00]"
                  />
                  <button type="submit" disabled={loading || !input.trim()} aria-label="Enviar mensagem" className="flex w-12 items-center justify-center bg-[#FF4D00] text-white hover:bg-[#d94100] disabled:opacity-40">
                    {loading ? <Loader2 size={17} className="animate-spin" /> : <Send size={17} />}
                  </button>
                </div>
              </form>
            </div>
          ) : null}

          {tool === "analysis" ? (
            <div className="p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl font-bold">Análise executiva do projeto</h2>
                  <p className="mt-1 text-sm text-[#716b64]">Cruza cronograma, progresso, orçamento, briefing, etapas e horas registradas.</p>
                </div>
                <button type="button" onClick={analyzeProject} disabled={loading || !selectedProjectId} className="inline-flex items-center gap-2 bg-[#FF4D00] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#d94100] disabled:opacity-40">
                  {loading ? <Loader2 size={15} className="animate-spin" /> : <BrainCircuit size={15} />} Analisar agora
                </button>
              </div>
              {analysis ? (
                <div className="mt-6 space-y-4">
                  <section className="border border-black/10 bg-[#f5f3ef] p-5">
                    <div className="flex items-center justify-between gap-3">
                      <h3 className="font-display text-lg font-bold">Diagnóstico</h3>
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold ${health.className}`}><HealthIcon size={13} /> {health.label}</span>
                    </div>
                    <p className="mt-3 text-sm leading-6 text-[#514d48]">{analysis.summary}</p>
                    <p className="mt-3 text-xs text-[#716b64]"><strong>Conclusão estimada:</strong> {analysis.estimatedCompletion}</p>
                  </section>
                  <div className="grid gap-4 md:grid-cols-2">
                    <ResultList title="Riscos" items={analysis.risks} tone="warning" />
                    <ResultList title="Oportunidades" items={analysis.opportunities} tone="success" />
                  </div>
                  <ResultList title="Recomendações priorizadas" items={analysis.recommendations} />
                </div>
              ) : (
                <div className="mt-20 text-center text-[#716b64]"><Target size={35} className="mx-auto mb-3 text-black/20" /><p className="text-sm">Selecione um projeto e execute a análise.</p></div>
              )}
            </div>
          ) : null}

          {tool === "stages" ? (
            <div className="p-6">
              <h2 className="font-display text-xl font-bold">Planejar etapa</h2>
              <p className="mt-1 text-sm text-[#716b64]">Receba uma lista verificável de entregáveis, esforço estimado e orientação de execução.</p>
              <div className="mt-5 flex flex-col gap-3 sm:flex-row">
                <div className="flex-1">
                  <label htmlFor="stage-name" className="mb-1 block text-xs font-bold text-[#514d48]">Nome da etapa</label>
                  <input id="stage-name" value={stageName} onChange={(event) => setStageName(event.target.value)} maxLength={200} className="w-full border border-black/15 px-3 py-2.5 text-sm outline-none focus:border-[#FF4D00]" />
                </div>
                <button type="button" onClick={suggestStages} disabled={loading || !stageName.trim()} className="mt-auto inline-flex items-center justify-center gap-2 bg-[#FF4D00] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#d94100] disabled:opacity-40">
                  {loading ? <Loader2 size={15} className="animate-spin" /> : <ClipboardCheck size={15} />} Gerar plano da etapa
                </button>
              </div>
              {stages ? (
                <div className="mt-6 grid gap-4 md:grid-cols-[1fr_240px]">
                  <ResultList title="Entregáveis sugeridos" items={stages.deliverables} />
                  <section className="border border-[#FF4D00]/25 bg-[#fff8f4] p-5">
                    <p className="font-mono-tech text-[9px] tracking-wider text-[#716b64]">ESFORÇO ESTIMADO</p>
                    <p className="mt-1 font-display text-3xl font-bold text-[#FF4D00]">{stages.estimatedHours}h</p>
                    <p className="mt-5 text-sm leading-6 text-[#514d48]">{stages.tips}</p>
                  </section>
                </div>
              ) : null}
            </div>
          ) : null}

          {tool === "feedback" ? (
            <div className="p-6">
              <h2 className="font-display text-xl font-bold">Responder feedback do cliente</h2>
              <p className="mt-1 text-sm text-[#716b64]">Transforme comentários soltos em uma resposta clara e um plano de revisão.</p>
              <div className="mt-5 grid gap-4 md:grid-cols-2">
                <div>
                  <label htmlFor="feedback-stage" className="mb-1 block text-xs font-bold text-[#514d48]">Etapa relacionada</label>
                  <input id="feedback-stage" value={feedbackStage} onChange={(event) => setFeedbackStage(event.target.value)} maxLength={200} placeholder="Ex.: Anteprojeto" className="w-full border border-black/15 px-3 py-2.5 text-sm outline-none focus:border-[#FF4D00]" />
                </div>
                <div className="md:col-span-2">
                  <label htmlFor="client-feedback" className="mb-1 block text-xs font-bold text-[#514d48]">Feedback recebido</label>
                  <textarea id="client-feedback" value={feedback} onChange={(event) => setFeedback(event.target.value)} rows={6} maxLength={6_000} placeholder="Cole aqui a mensagem ou os comentários do cliente…" className="w-full resize-y border border-black/15 px-3 py-2.5 text-sm outline-none focus:border-[#FF4D00]" />
                </div>
              </div>
              <button type="button" onClick={draftFeedback} disabled={loading || !feedback.trim()} className="mt-3 inline-flex items-center gap-2 bg-[#FF4D00] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#d94100] disabled:opacity-40">
                {loading ? <Loader2 size={15} className="animate-spin" /> : <FilePenLine size={15} />} Criar rascunho
              </button>
              {feedbackResult ? (
                <div className="mt-6 space-y-4">
                  <section className="border border-black/10 bg-[#f5f3ef] p-5">
                    <div className="flex items-center justify-between gap-3">
                      <h3 className="font-display text-lg font-bold">Mensagem sugerida</h3>
                      <span className="bg-white px-2 py-1 text-xs font-bold text-[#514d48]">{feedbackResult.estimatedRevisionDays} dia(s) estimados</span>
                    </div>
                    <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-[#292622]">{feedbackResult.response}</p>
                  </section>
                  <ResultList title="Ações da revisão" items={feedbackResult.actionItems} />
                </div>
              ) : null}
            </div>
          ) : null}
        </main>
      </div>
    </div>
  );
}
