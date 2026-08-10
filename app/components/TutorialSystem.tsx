"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Check,
  ClipboardCheck,
  FolderKanban,
  HelpCircle,
  Lightbulb,
  PackageCheck,
  Play,
  Sparkles,
  Users,
  X,
} from "lucide-react";

type TutorialPage =
  | "dashboard"
  | "assistente"
  | "relatorios"
  | "projetos"
  | "briefing"
  | "cotacoes"
  | "horas"
  | "capacidade"
  | "fornecedores"
  | "portal"
  | "comunicacao"
  | "orcamento"
  | "billing";

interface TutorialSystemProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onNavigate: (page: TutorialPage) => void;
  userKey: string;
}

interface TourStep {
  target: string;
  title: string;
  description: string;
  practicalTip: string;
}

interface TargetRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

const TOUR_STEPS: TourStep[] = [
  {
    target: "[data-tour='dashboard-overview']",
    title: "Seu centro de comando",
    description: "O dashboard reúne o que precisa de atenção: receita, horas, projetos ativos e aprovações pendentes.",
    practicalTip: "Comece o dia por aqui para identificar atrasos e pendências antes de abrir cada projeto.",
  },
  {
    target: "[data-tour='dashboard-kpis']",
    title: "Indicadores do escritório",
    description: "Estes cartões mostram rapidamente o volume financeiro, as horas registradas e o andamento da operação.",
    practicalTip: "Use os indicadores junto do relatório executivo para acompanhar tendência, não apenas valores isolados.",
  },
  {
    target: "[data-tour='nav-assistente']",
    title: "Ajuda e análise com IA",
    description: "Converse com o assistente sobre o uso do Canonê ou use os dados do projeto para analisar riscos, planejar etapas e preparar respostas.",
    practicalTip: "Selecione um projeto antes de perguntar para receber orientações contextualizadas. A IA está disponível nos planos Pro IA e Enterprise.",
  },
  {
    target: "[data-tour='nav-projetos']",
    title: "Projetos e execução",
    description: "Crie projetos, organize etapas e tarefas, defina responsáveis, acompanhe prazos, arquivos, aprovações, alterações de escopo e rentabilidade.",
    practicalTip: "Cadastre as datas e horas previstas desde o início para que saúde, capacidade e margem sejam confiáveis.",
  },
  {
    target: "[data-tour='nav-briefing']",
    title: "Briefing estruturado",
    description: "Centralize as necessidades do cliente e transforme respostas dispersas em requisitos claros para o projeto.",
    practicalTip: "Revise o briefing com o cliente antes de avançar para reduzir retrabalho nas etapas seguintes.",
  },
  {
    target: "[data-tour='nav-cotacoes']",
    title: "Cotações profissionais",
    description: "Monte solicitações, envie links seguros aos fornecedores, receba preços por item e compare propostas no mesmo padrão.",
    practicalTip: "Descreva unidade, quantidade, frete, impostos e validade para evitar comparações incompletas.",
  },
  {
    target: "[data-tour='nav-horas']",
    title: "Horas e rentabilidade",
    description: "Registre o tempo por projeto e etapa. O Canonê cruza horas, custos e orçamento para mostrar a rentabilidade real.",
    practicalTip: "Lance as horas diariamente; registros acumulados no fim da semana costumam perder precisão.",
  },
  {
    target: "[data-tour='nav-capacidade']",
    title: "Capacidade da equipe",
    description: "Veja a carga de trabalho e antecipe sobrecarga ou ociosidade antes de distribuir novas tarefas.",
    practicalTip: "Consulte a capacidade antes de prometer uma nova data ao cliente.",
  },
  {
    target: "[data-tour='nav-fornecedores']",
    title: "Base de fornecedores",
    description: "Mantenha contatos, categorias, histórico de participação e desempenho dos fornecedores em um só lugar.",
    practicalTip: "Atualize os dados após cada compra para construir uma base de decisão confiável.",
  },
  {
    target: "[data-tour='nav-portal']",
    title: "Portal do cliente",
    description: "Compartilhe o andamento, receba mensagens e aprovações formais sem depender de conversas espalhadas.",
    practicalTip: "Use links com prazo de validade e registre decisões importantes dentro do portal.",
  },
  {
    target: "[data-tour='nav-comunicacao']",
    title: "Comunicação centralizada",
    description: "Organize as conversas da equipe e mantenha o contexto relacionado ao trabalho do escritório.",
    practicalTip: "Evite decisões somente por mensagens externas; registre o resultado no projeto.",
  },
  {
    target: "[data-tour='nav-orcamento']",
    title: "Propostas e orçamento",
    description: "Calcule honorários, organize itens e gere propostas comerciais com valores e condições claros.",
    practicalTip: "Inclua horas, revisões previstas e itens fora do escopo para proteger a margem do escritório.",
  },
  {
    target: "[data-tour='nav-relatorios']",
    title: "Visão executiva",
    description: "Acompanhe orçamento, valores a receber, atrasos e progresso de toda a carteira de projetos.",
    practicalTip: "Faça uma revisão semanal do relatório para agir antes que pequenos desvios virem prejuízo.",
  },
  {
    target: "[data-tour='nav-billing']",
    title: "Plano e assinatura",
    description: "Consulte seu plano, uso e dados da assinatura. O acesso fica separado da gestão financeira dos projetos.",
    practicalTip: "Este módulo cuida da assinatura do Canonê; cobranças de clientes ficam dentro dos projetos.",
  },
];

const MODULES = [
  { icon: Sparkles, title: "Assistente IA", text: "Ajuda sobre o Canonê, análises, planejamento e respostas contextualizadas." },
  { icon: FolderKanban, title: "Projetos", text: "Etapas, tarefas, prazos, arquivos, escopo e rentabilidade." },
  { icon: ClipboardCheck, title: "Clientes", text: "Briefing, portal, mensagens e aprovações rastreáveis." },
  { icon: PackageCheck, title: "Compras", text: "Fornecedores, solicitações e comparação de cotações." },
  { icon: Users, title: "Equipe", text: "Horas, responsáveis e planejamento de capacidade." },
  { icon: BarChart3, title: "Gestão", text: "Orçamentos, recebimentos, saúde e visão executiva." },
];

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

export default function TutorialSystem({ open, onOpenChange, onNavigate, userKey }: TutorialSystemProps) {
  const storagePrefix = useMemo(() => `arqflow:tutorial:v1:${userKey}`, [userKey]);
  const [mode, setMode] = useState<"welcome" | "tour" | "complete">("welcome");
  const [stepIndex, setStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState<TargetRect | null>(null);
  const [resumeStep, setResumeStep] = useState(0);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const seen = window.localStorage.getItem(`${storagePrefix}:seen`);
      const savedStep = Number(window.localStorage.getItem(`${storagePrefix}:step`) ?? 0);
      setResumeStep(Number.isFinite(savedStep) ? clamp(savedStep, 0, TOUR_STEPS.length - 1) : 0);
      if (!seen) onOpenChange(true);
    });

    return () => window.cancelAnimationFrame(frame);
  }, [onOpenChange, storagePrefix]);

  useEffect(() => {
    if (!open || mode !== "tour") return;

    const updateTarget = () => {
      const element = document.querySelector<HTMLElement>(TOUR_STEPS[stepIndex].target);
      if (!element) {
        setTargetRect(null);
        return;
      }
      const rect = element.getBoundingClientRect();
      setTargetRect({ top: rect.top, left: rect.left, width: rect.width, height: rect.height });
      element.scrollIntoView({ behavior: "smooth", block: "nearest" });
    };

    const frame = window.requestAnimationFrame(updateTarget);
    window.addEventListener("resize", updateTarget);
    window.addEventListener("scroll", updateTarget, true);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", updateTarget);
      window.removeEventListener("scroll", updateTarget, true);
    };
  }, [mode, open, stepIndex]);

  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      window.localStorage.setItem(`${storagePrefix}:seen`, "true");
      onOpenChange(false);
      setMode("welcome");
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [onOpenChange, open, storagePrefix]);

  const markSeen = () => window.localStorage.setItem(`${storagePrefix}:seen`, "true");

  const closeTutorial = () => {
    markSeen();
    onOpenChange(false);
    setMode("welcome");
  };

  const startTour = () => {
    onNavigate("dashboard");
    setStepIndex(resumeStep);
    setMode("tour");
    markSeen();
  };

  const openAIHelp = () => {
    markSeen();
    onOpenChange(false);
    setMode("welcome");
    onNavigate("assistente");
  };

  const goToStep = (nextStep: number) => {
    const safeStep = clamp(nextStep, 0, TOUR_STEPS.length - 1);
    setStepIndex(safeStep);
    setResumeStep(safeStep);
    window.localStorage.setItem(`${storagePrefix}:step`, String(safeStep));
  };

  const finishTour = () => {
    window.localStorage.setItem(`${storagePrefix}:completed`, "true");
    window.localStorage.removeItem(`${storagePrefix}:step`);
    setResumeStep(0);
    setMode("complete");
  };

  if (!open) return null;

  if (mode === "welcome" || mode === "complete") {
    const completed = mode === "complete";
    return (
      <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm" role="presentation">
        <section
          aria-labelledby="tutorial-title"
          aria-modal="true"
          className="relative max-h-[90vh] w-full max-w-3xl overflow-y-auto border border-black/10 bg-[#f5f3ef] shadow-2xl"
          role="dialog"
        >
          <button onClick={closeTutorial} className="absolute right-4 top-4 z-10 p-2 text-black/45 transition-colors hover:text-black" aria-label="Fechar tutorial">
            <X size={20} />
          </button>
          <div className="grid md:grid-cols-[.85fr_1.15fr]">
            <div className="flex flex-col justify-between bg-[#0f0f0f] p-8 text-white md:p-10">
              <div>
                <div className="mb-8 flex h-12 w-12 items-center justify-center bg-[#FF4D00] text-white">
                  {completed ? <Check size={24} /> : <HelpCircle size={24} />}
                </div>
                <p className="font-mono-tech text-[10px] tracking-[.18em] text-[#FF4D00]">CANONÊ / PRIMEIROS PASSOS</p>
                <h2 id="tutorial-title" className="mt-3 font-display text-3xl font-bold leading-tight">
                  {completed ? "Tutorial concluído" : "Conheça seu escritório digital"}
                </h2>
                <p className="mt-4 text-sm leading-6 text-white/60">
                  {completed
                    ? "Você já conhece o fluxo principal. O botão Ajuda fica sempre disponível para rever este conteúdo."
                    : "Em poucos minutos, você aprende onde cada função está e como usar o Canonê na rotina real do escritório."}
                </p>
              </div>
              <div className="mt-8 border-t border-white/15 pt-5 text-xs text-white/45">
                Tour guiado · {TOUR_STEPS.length} etapas · aproximadamente 4 minutos
              </div>
            </div>

            <div className="p-7 md:p-10">
              <p className="mb-4 text-xs font-semibold uppercase tracking-wider text-black/45">O que você vai aprender</p>
              <div className="space-y-3">
                {MODULES.map(({ icon: Icon, title, text }) => (
                  <div key={title} className="flex gap-3 border-b border-black/10 pb-3 last:border-0">
                    <div className="mt-0.5 flex h-8 w-8 flex-none items-center justify-center bg-[#FF4D00]/10 text-[#FF4D00]"><Icon size={16} /></div>
                    <div><p className="text-sm font-bold">{title}</p><p className="mt-0.5 text-xs leading-5 text-black/50">{text}</p></div>
                  </div>
                ))}
              </div>
              <div className="mt-7 flex flex-wrap gap-3">
                <button onClick={startTour} className="flex items-center gap-2 bg-[#FF4D00] px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-[#d94100]">
                  <Play size={15} fill="currentColor" />
                  {resumeStep > 0 && !completed ? `Continuar da etapa ${resumeStep + 1}` : completed ? "Refazer tutorial" : "Iniciar tutorial"}
                </button>
                <button onClick={openAIHelp} className="flex items-center gap-2 border border-black/15 bg-white px-4 py-3 text-sm font-bold text-black transition-colors hover:border-[#FF4D00] hover:text-[#FF4D00]">
                  <Sparkles size={15} /> Perguntar à IA
                </button>
                <button onClick={closeTutorial} className="px-4 py-3 text-sm font-semibold text-black/50 transition-colors hover:text-black">
                  {completed ? "Voltar ao dashboard" : "Explorar sozinho"}
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>
    );
  }

  const step = TOUR_STEPS[stepIndex];
  const padding = 7;
  const tooltipWidth = Math.min(390, window.innerWidth - 32);
  const placeRight = targetRect ? targetRect.left + targetRect.width + tooltipWidth + 24 < window.innerWidth : false;
  const tooltipLeft = targetRect
    ? placeRight
      ? targetRect.left + targetRect.width + 16
      : clamp(targetRect.left - tooltipWidth - 16, 16, window.innerWidth - tooltipWidth - 16)
    : (window.innerWidth - tooltipWidth) / 2;
  const tooltipTop = targetRect
    ? clamp(targetRect.top, 16, window.innerHeight - 420)
    : clamp((window.innerHeight - 360) / 2, 16, window.innerHeight - 380);

  return (
    <div className="fixed inset-0 z-[100]" role="dialog" aria-modal="true" aria-label="Tour guiado do Canonê">
      {targetRect ? (
        <>
          <div className="absolute left-0 right-0 top-0 bg-black/70" style={{ height: Math.max(0, targetRect.top - padding) }} />
          <div className="absolute bottom-0 left-0 right-0 bg-black/70" style={{ top: targetRect.top + targetRect.height + padding }} />
          <div className="absolute left-0 bg-black/70" style={{ top: targetRect.top - padding, width: Math.max(0, targetRect.left - padding), height: targetRect.height + padding * 2 }} />
          <div className="absolute right-0 bg-black/70" style={{ top: targetRect.top - padding, left: targetRect.left + targetRect.width + padding, height: targetRect.height + padding * 2 }} />
          <div
            className="pointer-events-none absolute border-2 border-[#FF4D00] shadow-[0_0_0_4px_rgba(255,77,0,.2)]"
            style={{ top: targetRect.top - padding, left: targetRect.left - padding, width: targetRect.width + padding * 2, height: targetRect.height + padding * 2 }}
          />
        </>
      ) : <div className="absolute inset-0 bg-black/70" />}

      <section className="absolute border border-black/10 bg-[#f5f3ef] p-6 shadow-2xl" style={{ top: tooltipTop, left: tooltipLeft, width: tooltipWidth }}>
        <div className="mb-5 flex items-center justify-between">
          <span className="font-mono-tech text-[10px] tracking-[.14em] text-[#FF4D00]">ETAPA {stepIndex + 1} / {TOUR_STEPS.length}</span>
          <button onClick={closeTutorial} className="text-black/35 hover:text-black" aria-label="Sair do tutorial"><X size={18} /></button>
        </div>
        <div className="mb-5 h-1 bg-black/10"><div className="h-full bg-[#FF4D00] transition-all" style={{ width: `${((stepIndex + 1) / TOUR_STEPS.length) * 100}%` }} /></div>
        <h2 className="font-display text-xl font-bold">{step.title}</h2>
        <p className="mt-2 text-sm leading-6 text-black/60">{step.description}</p>
        <div className="mt-4 flex gap-2 bg-[#FF4D00]/8 p-3 text-xs leading-5 text-black/60">
          <Lightbulb size={15} className="mt-0.5 flex-none text-[#FF4D00]" />
          <span><strong className="text-black">Na prática:</strong> {step.practicalTip}</span>
        </div>
        <div className="mt-6 flex items-center justify-between">
          <button onClick={closeTutorial} className="text-xs font-semibold text-black/40 hover:text-black">Pular tutorial</button>
          <div className="flex gap-2">
            <button onClick={() => goToStep(stepIndex - 1)} disabled={stepIndex === 0} className="flex items-center gap-1 border border-black/15 px-3 py-2 text-xs font-semibold disabled:opacity-30"><ArrowLeft size={13} /> Voltar</button>
            <button onClick={stepIndex === TOUR_STEPS.length - 1 ? finishTour : () => goToStep(stepIndex + 1)} className="flex items-center gap-1 bg-[#FF4D00] px-4 py-2 text-xs font-bold text-white hover:bg-[#d94100]">
              {stepIndex === TOUR_STEPS.length - 1 ? <><Check size={13} /> Concluir</> : <>Próximo <ArrowRight size={13} /></>}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
