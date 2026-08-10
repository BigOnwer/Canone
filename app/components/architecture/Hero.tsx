"use client";
import { useRef, useState, useEffect } from "react";
import { ArrowUpRight } from "lucide-react";

const HERO_IMG =
  "https://images.unsplash.com/photo-1503387762-592deb58ef4e?w=1600&q=80";

export default function Hero() {
  const containerRef = useRef<HTMLElement>(null);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const handleMove = (e: MouseEvent) => {
      if (!containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width - 0.5;
      const y = (e.clientY - rect.top) / rect.height - 0.5;
      setMousePos({ x, y });
    };
    const el = containerRef.current;
    el?.addEventListener("mousemove", handleMove);
    return () => el?.removeEventListener("mousemove", handleMove);
  }, []);

  return (
    <section
      ref={containerRef}
      className="relative min-h-screen flex flex-col justify-between overflow-hidden cursor-crosshair"
    >
      {/* Background image with parallax */}
      <div
        className="absolute inset-0 bg-cover bg-center transition-transform duration-300 ease-out"
        style={{
          backgroundImage: `url(${HERO_IMG})`,
          transform: `scale(1.15) translate(${mousePos.x * -20}px, ${mousePos.y * -20}px)`,
          opacity: 0.18,
        }}
      />
      {/* Parametric grid reacting to mouse */}
      <div
        className="absolute inset-0 blueprint-grid-fine transition-transform duration-500 ease-out"
        style={{ transform: `translate(${mousePos.x * 15}px, ${mousePos.y * 15}px)` }}
      />
      {/* Gradient overlay */}
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-[var(--bg,#f5f3ef)]" />

      {/* Crosshair following mouse */}
      <div
        className="absolute w-px h-full pointer-events-none transition-all duration-300"
        style={{ left: `${50 + mousePos.x * 100}%`, background: "rgba(255,77,0,.15)" }}
      />
      <div
        className="absolute h-px w-full pointer-events-none transition-all duration-300"
        style={{ top: `${50 + mousePos.y * 100}%`, background: "rgba(255,77,0,.15)" }}
      />

      {/* Content */}
      <div className="relative z-10 flex-1 flex flex-col justify-center px-6 md:px-12 lg:px-20 pt-32">
        <div className="flex items-center gap-3 mb-8 font-mono-tech text-xs uppercase tracking-widest text-secondary">
          <span className="w-8 h-px bg-accent inline-block" />
          <span>Gestão de Projetos / Arquitetura / Para Escritórios e Freelancers</span>
        </div>

        <h1 className="font-display font-bold leading-[0.85] tracking-tight">
          <span className="block text-[16vw] md:text-[11vw] lg:text-[10rem]">Projete.</span>
          <span className="block text-[16vw] md:text-[11vw] lg:text-[10rem] text-stroke">Entregue.</span>
        </h1>

        <div className="mt-10 flex flex-col lg:flex-row gap-8 lg:items-end justify-between">
          <p className="max-w-md text-lg text-muted-foreground leading-relaxed">
            Gestão completa de projetos de arquitetura — do briefing à entrega final.
            Para escritórios, freelancers e prestadores de serviço que trabalham com precisão.
          </p>

          <div className="flex flex-col sm:flex-row gap-4">
            <a
              href="/cadastro"
              className="material-hover clip-corner px-8 py-5 font-display font-medium uppercase tracking-wide text-sm flex items-center gap-3 group"
            >
              Criar conta grátis
              <ArrowUpRight className="w-5 h-5 transition-transform group-hover:translate-x-1 group-hover:-translate-y-1" />
            </a>
            <a
              href="#blueprint"
              className="px-8 py-5 border border-foreground font-mono-tech text-xs uppercase tracking-widest hover:bg-foreground hover:text-background transition-colors clip-corner flex items-center"
            >
              Ver Plataforma
            </a>
          </div>
        </div>
      </div>

      {/* Bottom metadata bar */}
      <div className="relative z-10 border-t border-foreground/10 px-6 md:px-12 lg:px-20 py-4 flex justify-between font-mono-tech text-[10px] uppercase tracking-widest text-secondary">
        <span>LAT 23.5°S / LON 46.6°W</span>
        <span className="hidden md:block">SCALE 1:100</span>
        <span className="flex items-center gap-2">
          SCROLL <span className="inline-block w-6 h-px bg-accent align-middle" /> 00.0m / 100m
        </span>
      </div>
    </section>
  );
}
