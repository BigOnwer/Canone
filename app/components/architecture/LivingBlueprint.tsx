"use client";
import { useRef } from "react";
import { motion, useScroll, useTransform } from "framer-motion";

const BLUEPRINT_IMG =
  "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=1600&q=80";

const features = [
  {
    label: "Orçamento & Custos",
    coord: "A-04",
    desc: "Controle financeiro de cada etapa: materiais, mão de obra e honorários.",
    side: "left",
    top: "18%",
  },
  {
    label: "Cronograma de Obra",
    coord: "B-12",
    desc: "Gantt visual por fases do projeto — do anteprojeto à entrega executiva.",
    side: "right",
    top: "45%",
  },
  {
    label: "Aprovações & ART",
    coord: "C-07",
    desc: "Acompanhe licenças, ARTs e aprovações em órgãos públicos em um só lugar.",
    side: "left",
    top: "72%",
  },
];

export default function LivingBlueprint() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });

  const imageScale = useTransform(scrollYProgress, [0, 0.5, 1], [0.85, 1.05, 1.15]);
  const wireframeOpacity = useTransform(scrollYProgress, [0.15, 0.55], [0, 1]);
  const annotationOpacity = useTransform(scrollYProgress, [0.25, 0.55], [0, 1]);

  return (
    <section id="blueprint" ref={ref} className="relative py-24 md:py-40 px-6 md:px-12 lg:px-20 overflow-hidden">
      <div className="mb-16 flex flex-col md:flex-row justify-between md:items-end gap-6">
        <div>
          <div className="font-mono-tech text-xs uppercase tracking-widest text-accent mb-4">[ 02 / Plataforma ]</div>
          <h2 className="font-display font-bold text-5xl md:text-7xl lg:text-8xl leading-none">
            A Planta<br /><span className="text-stroke">Viva</span>
          </h2>
        </div>
        <p className="max-w-sm text-muted-foreground leading-relaxed">
          Cada projeto vira um painel vivo: orçamento, cronograma, aprovações e comunicação com o cliente — tudo integrado em um único ambiente de trabalho.
        </p>
      </div>

      {/* Blueprint viewport */}
      <div className="relative aspect-[16/10] overflow-hidden border border-foreground/10 clip-corner bg-foreground/5">
        <motion.div
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: `url(${BLUEPRINT_IMG})`, scale: imageScale }}
        />
        <motion.div className="absolute inset-0 blueprint-grid" style={{ opacity: wireframeOpacity }} />
        {/* Scan line */}
        <div className="absolute inset-x-0 h-px bg-accent animate-scan" />

        {/* Annotations */}
        <motion.div style={{ opacity: annotationOpacity }} className="absolute inset-0">
          {features.map((f) => (
            <div
              key={f.coord}
              className="absolute glass-panel clip-tag px-4 py-3 max-w-[200px]"
              style={{
                top: f.top,
                left: f.side === "left" ? "5%" : "auto",
                right: f.side === "right" ? "5%" : "auto",
              }}
            >
              <div className="font-mono-tech text-[10px] text-accent mb-1">{f.coord}</div>
              <div className="font-display font-medium text-sm">{f.label}</div>
              <div className="font-mono-tech text-[10px] text-secondary mt-1">{f.desc}</div>
              <div
                className="absolute top-1/2 w-12 h-px bg-accent"
                style={{
                  right: f.side === "left" ? "-48px" : "auto",
                  left: f.side === "right" ? "-48px" : "auto",
                }}
              />
            </div>
          ))}
        </motion.div>

        {/* Corner markers */}
        <div className="absolute top-4 left-4 font-mono-tech text-[10px] text-secondary">+ NW</div>
        <div className="absolute top-4 right-4 font-mono-tech text-[10px] text-secondary">NE +</div>
        <div className="absolute bottom-4 left-4 font-mono-tech text-[10px] text-secondary">+ SW</div>
        <div className="absolute bottom-4 right-4 font-mono-tech text-[10px] text-secondary">SE +</div>
      </div>
    </section>
  );
}
