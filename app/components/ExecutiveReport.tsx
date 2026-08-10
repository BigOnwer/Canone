"use client";

import { useEffect, useState } from "react";
import { BarChart3 } from "lucide-react";

interface ExecutiveReportData {
  totals: {
    active: number;
    budget: number;
    delayedProjects: number;
    openReceivables: number;
  };
  projects: Array<{
    id: string;
    name: string;
    progress: number;
    delayed: boolean;
  }>;
}

const formatCurrency = (value: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value);

export default function ExecutiveReport() {
  const [data, setData] = useState<ExecutiveReportData | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    async function loadReport() {
      try {
        const response = await fetch("/api/reports/executive");
        if (!response.ok) throw new Error("Não foi possível carregar o relatório.");
        setData(await response.json() as ExecutiveReportData);
      } catch {
        setError(true);
      }
    }

    void loadReport();
  }, []);

  if (error) return <div className="p-8">Não foi possível carregar o relatório agora.</div>;
  if (!data) return <div className="p-8">Carregando relatório…</div>;

  const cards = [
    ["Projetos ativos", data.totals.active],
    ["Orçamento", formatCurrency(data.totals.budget)],
    ["A receber", formatCurrency(data.totals.openReceivables / 100)],
    ["Atrasos", data.totals.delayedProjects],
  ];

  return (
    <div className="mx-auto max-w-6xl p-6">
      <p className="font-mono-tech text-[10px] tracking-[.15em] text-[#FF4D00]">STUDIO / EXECUTIVE REPORT</p>
      <h1 className="mt-1 flex gap-2 font-display text-3xl font-bold"><BarChart3 />Relatório executivo</h1>
      <div className="mt-6 grid gap-4 sm:grid-cols-4">
        {cards.map(([label, value]) => (
          <div key={String(label)} className="clip-corner border border-black/10 bg-white p-5">
            <p className="text-xs text-slate-500">{label}</p>
            <p className="mt-1 font-display text-2xl font-bold">{value}</p>
          </div>
        ))}
      </div>
      <div className="clip-corner mt-6 divide-y border border-black/10 bg-white">
        {data.projects.map((project) => (
          <div key={project.id} className="flex justify-between p-4 text-sm">
            <span>{project.name}</span>
            <span>{project.progress}% {project.delayed ? "· Atrasado" : ""}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
