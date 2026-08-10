"use client";
import { motion } from "framer-motion";

const architects = [
  { name: "Ana (Arq.)",       color: "#FF4D00", x: "12%", y: "25%", delay: 0   },
  { name: "Pedro (Cliente)",  color: "#0066FF", x: "55%", y: "15%", delay: 0.8 },
  { name: "Lucas (Freelancer)",color:"#00C853", x: "35%", y: "60%", delay: 1.6 },
  { name: "Sara (Eng.)",      color: "#E040FB", x: "72%", y: "50%", delay: 2.4 },
];

const features = [
  {
    num: "01",
    title: "Compartilhamento com Clientes",
    desc: "Envie um link de acompanhamento ao cliente. Ele aprova etapas, comenta e assina propostas — sem precisar de conta.",
  },
  {
    num: "02",
    title: "Equipe & Subcontratados",
    desc: "Adicione engenheiros, designers e prestadores por projeto. Cada um vê apenas o que é relevante para sua função.",
  },
  {
    num: "03",
    title: "Comunicação Centralizada",
    desc: "Chega de WhatsApp perdido. Comentários, revisões e aprovações ficam no histórico do projeto, para sempre.",
  },
];

export default function CollaborationMatrix() {
  return (
    <section id="collaboration" className="relative py-24 md:py-40 overflow-hidden">
      <div className="absolute inset-0 blueprint-grid opacity-30" style={{ transform: "skewY(-2deg) scale(1.1)" }} />

      <div className="relative px-6 md:px-12 lg:px-20">
        <div className="mb-16">
          <div className="font-mono-tech text-xs uppercase tracking-widest text-accent mb-4">[ 03 / Colaboração ]</div>
          <h2 className="font-display font-bold text-5xl md:text-7xl lg:text-8xl leading-none">
            Clientes &<br /><span className="text-stroke">Equipes</span>
          </h2>
        </div>

        {/* Canvas with cursors */}
        <div className="relative h-[500px] border border-foreground/10 clip-corner bg-foreground/5 overflow-hidden">
          {/* Project drawing mockup */}
          <svg className="absolute inset-0 w-full h-full opacity-15" viewBox="0 0 800 500" preserveAspectRatio="xMidYMid meet">
            <rect x="80"  y="80"  width="280" height="200" fill="none" stroke="currentColor" strokeWidth="1" />
            <rect x="180" y="180" width="140" height="140" fill="none" stroke="currentColor" strokeWidth="1" />
            <line x1="80"  y1="80"  x2="360" y2="280" stroke="currentColor" strokeWidth="0.5" strokeDasharray="4 4" />
            <circle cx="250" cy="250" r="70" fill="none" stroke="currentColor" strokeWidth="1" />
            <line x1="400" y1="50"  x2="400" y2="450" stroke="currentColor" strokeWidth="0.5" />
            <line x1="420" y1="100" x2="720" y2="100" stroke="currentColor" strokeWidth="1" />
            <line x1="420" y1="200" x2="720" y2="200" stroke="currentColor" strokeWidth="1" />
            <line x1="420" y1="300" x2="720" y2="300" stroke="currentColor" strokeWidth="1" />
            <text x="430" y="90" fill="currentColor" fontSize="10" fontFamily="monospace">CORTE A-A&apos;</text>
          </svg>

          {/* Animated cursors */}
          {architects.map((a) => (
            <motion.div
              key={a.name}
              className="absolute"
              initial={{ x: 0, y: 0 }}
              animate={{ x: [0, 40, -25, 0], y: [0, -30, 35, 0] }}
              transition={{ duration: 5, repeat: Infinity, delay: a.delay, ease: "easeInOut" }}
              style={{ left: a.x, top: a.y }}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill={a.color}>
                <path d="M5 3l14 9-7 1-2 7-5-17z" />
              </svg>
              <div
                className="absolute top-5 left-4 px-2 py-0.5 font-mono-tech text-[10px] text-white whitespace-nowrap animate-cursor-pulse"
                style={{ backgroundColor: a.color }}
              >
                {a.name}
              </div>
            </motion.div>
          ))}

          {/* Stats */}
          <div className="absolute bottom-6 left-6 right-6 flex justify-between font-mono-tech text-[10px] uppercase tracking-widest text-secondary">
            <span className="flex items-center gap-2">
              <span className="w-2 h-2 bg-green-500 rounded-full animate-cursor-pulse" />
              4 Usuários Ativos
            </span>
            <span className="hidden md:block">Sincronizado em Tempo Real</span>
          </div>
        </div>

        {/* Feature grid */}
        <div className="mt-12 grid md:grid-cols-3 gap-8">
          {features.map((f) => (
            <div key={f.num} className="border-t border-foreground/20 pt-6 group cursor-default">
              <div className="font-mono-tech text-[10px] text-accent mb-3">{f.num}</div>
              <h3 className="font-display font-medium text-xl mb-3">{f.title}</h3>
              <p className="text-muted-foreground text-sm leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
