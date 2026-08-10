"use client";

import { useState } from "react";
import { PLANS } from "@/app/lib/plans";

const plans = [
  { key: "free", scale: "Free", size: "Para começar", floors: 2 },
  { key: "pro", scale: "Pro", size: "Freelancers & estúdios", floors: 6 },
  { key: "pro_ai", scale: "Pro IA", size: "Estúdios com inteligência", floors: 8 },
  { key: "enterprise", scale: "Enterprise", size: "Equipes em expansão", floors: 10 },
] as const;

export default function SpecificationConsole() {
  const [selected, setSelected] = useState(0);
  const [checkingOut, setCheckingOut] = useState(false);
  const plan = plans[selected];
  const planDetails = PLANS[plan.key];

  const startCheckout = async () => {
    if (plan.key === "free") {
      window.location.assign("/cadastro");
      return;
    }

    setCheckingOut(true);
    try {
      const response = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan: plan.key }),
      });

      if (response.status === 401) {
        const next = `/dashboard/billing?plan=${plan.key}`;
        window.location.assign(`/login?next=${encodeURIComponent(next)}`);
        return;
      }

      const data = await response.json();
      if (!response.ok || !data.url) throw new Error(data.error ?? "Não foi possível iniciar o checkout.");
      window.location.assign(data.url);
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "Não foi possível iniciar o checkout.");
      setCheckingOut(false);
    }
  };

  return (
    <section id="specification" className="relative py-24 md:py-40 px-6 md:px-12 lg:px-20 overflow-hidden">
      <div className="absolute inset-0 blueprint-grid opacity-20" />

      <div className="relative">
        <div className="mb-16">
          <div className="font-mono-tech text-xs uppercase tracking-widest text-accent mb-4">[ 04 / Especificação ]</div>
          <h2 className="font-display font-bold text-5xl md:text-7xl lg:text-8xl leading-none">Seletor de<br /><span className="text-stroke">Escala</span></h2>
          <p className="mt-6 max-w-lg text-muted-foreground leading-relaxed">Do primeiro projeto ao escritório em expansão. Escolha a escala certa e siga para um checkout seguro via Stripe.</p>
        </div>

        <div className="grid lg:grid-cols-2 gap-12 items-center">
          <div className="relative h-80 md:h-96 flex items-end justify-center gap-1 border-b border-foreground/20">
            <div className="absolute bottom-0 inset-x-0 flex justify-center gap-px">
              {[...Array(10)].map((_, index) => {
                const active = index < plan.floors;
                return <div key={index} className="w-full max-w-[36px] transition-all duration-500 ease-out" style={{ height: active ? `${(index + 1) * 28}px` : "8px", backgroundColor: active ? "#0f0f0f" : "transparent", border: !active ? "1px dashed #ccc" : "none", opacity: active ? 1 : 0.25 }} />;
              })}
            </div>
            <div className="absolute top-4 left-0 font-mono-tech text-[10px] uppercase tracking-widest text-secondary">CORTE ELEVACIONAL</div>
            <div className="absolute top-4 right-0 font-mono-tech text-[10px] text-accent">{plan.floors} PAVIMENTOS</div>
          </div>

          <div>
            <div className="flex justify-between items-baseline mb-2"><h3 className="font-display font-bold text-3xl">{plan.scale}</h3><span className="font-mono-tech text-xs text-secondary">{plan.size}</span></div>
            <div className="flex items-baseline gap-2 mb-8"><span className="font-display font-bold text-6xl">{planDetails.price === 0 ? "Grátis" : `R$${planDetails.price}`}</span>{planDetails.price > 0 && <span className="font-mono-tech text-sm text-secondary">/mês</span>}</div>

            <div className="mb-8">
              <input type="range" min="0" max={plans.length - 1} step="1" value={selected} onChange={(event) => setSelected(Number(event.target.value))} className="w-full h-1 appearance-none cursor-pointer" style={{ accentColor: "#FF4D00", background: "rgba(15,15,15,.1)" }} />
              <div className="flex justify-between mt-3 font-mono-tech text-[10px] uppercase tracking-widest flex-wrap gap-y-2">
                {plans.map((item, index) => <button key={item.key} onClick={() => setSelected(index)} className={`transition-colors ${selected === index ? "text-accent" : "text-secondary hover:text-foreground"}`}>{item.scale}</button>)}
              </div>
            </div>

            <ul className="space-y-3 mb-8">
              {planDetails.features.map((feature) => <li key={feature} className="flex items-center gap-3 text-sm"><span className="w-1.5 h-1.5 flex-shrink-0 bg-accent" />{feature}</li>)}
            </ul>

            <button onClick={startCheckout} disabled={checkingOut} className="material-hover clip-corner px-8 py-4 font-display font-medium uppercase tracking-wide text-sm w-full flex items-center justify-center disabled:opacity-60">
              {checkingOut ? "Abrindo checkout..." : plan.key === "free" ? "Criar conta grátis" : "Assinar com Stripe"}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
