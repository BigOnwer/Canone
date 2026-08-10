const footerSections: Record<string, string[]> = {
  Plataforma: ["Blueprint Intelligence", "Gestão de Projetos", "Colaboração em Tempo Real", "Cronograma BIM"],
  Empresa:    ["Sobre o Cânone", "Manifesto", "Carreiras", "Imprensa"],
  Recursos:   ["Documentação", "Tutoriais", "API Reference", "Status do Sistema"],
  Legal:      ["Privacidade", "Termos de Uso", "Cookies", "LGPD"],
};

export default function BlueprintFooter() {
  return (
    <footer className="relative border-t border-foreground/20 bg-foreground text-background overflow-hidden">
      <div className="absolute inset-0 opacity-5">
        <div className="absolute inset-0 blueprint-grid" />
      </div>

      <div className="relative px-6 md:px-12 lg:px-20 py-20">
        {/* Cross-section technical drawing */}
        <div className="mb-16">
          <div className="font-mono-tech text-[10px] uppercase tracking-widest text-background/40 mb-4">
            [ CORTE TRANSVERSAL / SEÇÃO A-A&apos; / ESCALA 1:200 ]
          </div>
          <svg viewBox="0 0 1200 220" className="w-full h-28 md:h-36">
            <line x1="0"    y1="180" x2="1200" y2="180" stroke="currentColor" strokeWidth="1.5" />
            <line x1="0"    y1="160" x2="1200" y2="160" stroke="currentColor" strokeWidth="0.5" strokeDasharray="4 4" />
            <path
              d="M100 180 L100 80 L200 80 L200 40 L350 40 L350 120 L500 120 L500 60 L700 60 L700 100 L850 100 L850 30 L950 30 L950 180 Z"
              fill="none" stroke="currentColor" strokeWidth="1"
            />
            <line x1="100" y1="130" x2="200" y2="130" stroke="currentColor" strokeWidth="0.5" />
            <line x1="350" y1="80"  x2="500" y2="80"  stroke="currentColor" strokeWidth="0.5" />
            <line x1="700" y1="80"  x2="850" y2="80"  stroke="currentColor" strokeWidth="0.5" />
            {[...Array(40)].map((_, i) => (
              <line key={i} x1={i * 30} y1="180" x2={i * 30 - 12} y2="200" stroke="currentColor" strokeWidth="0.5" />
            ))}
            <line x1="100" y1="210" x2="950" y2="210" stroke="#FF4D00" strokeWidth="0.5" />
            <line x1="100" y1="205" x2="100" y2="215" stroke="#FF4D00" strokeWidth="0.5" />
            <line x1="950" y1="205" x2="950" y2="215" stroke="#FF4D00" strokeWidth="0.5" />
            <text x="525" y="207" fill="#FF4D00" fontSize="10" fontFamily="monospace" textAnchor="middle">85.0m</text>
            <text x="150" y="75"  fill="currentColor" fontSize="8" fontFamily="monospace" opacity="0.5">Rés-do-chão</text>
            <text x="275" y="35"  fill="currentColor" fontSize="8" fontFamily="monospace" opacity="0.5">Piso 01</text>
            <text x="900" y="25"  fill="currentColor" fontSize="8" fontFamily="monospace" opacity="0.5">Cobertura</text>
          </svg>
        </div>

        {/* Links grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mb-16">
          {Object.entries(footerSections).map(([title, links]) => (
            <div key={title}>
              <h4 className="font-mono-tech text-[10px] uppercase tracking-widest text-accent mb-4">{title}</h4>
              <ul className="space-y-2.5">
                {links.map((link) => (
                  <li key={link}>
                    <a href="#" className="text-sm text-background/60 hover:text-accent transition-colors">{link}</a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Bottom bar */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 pt-8 border-t border-background/10">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 border-2 border-background relative">
              <div className="absolute inset-1 bg-accent" />
            </div>
            <span className="font-display font-bold text-2xl tracking-tight">CÂNONE DIGITAL</span>
          </div>
          <div className="font-mono-tech text-[10px] uppercase tracking-widest text-background/40">
            © 2026 / Blueprint Intelligence / Todos os direitos reservados
          </div>
        </div>
      </div>
    </footer>
  );
}
