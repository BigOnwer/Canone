import Link from "next/link";

const testFeatures = [
  "Projetos e tarefas ilimitados durante os testes",
  "Equipe e planejamento de capacidade",
  "Briefings, arquivos e aprovações",
  "Portal e comunicação com clientes",
  "Horas, custos e rentabilidade",
  "Cotações e fornecedores",
  "Relatórios e indicadores executivos",
  "Assistente e recursos de inteligência artificial",
];

export default function SpecificationConsole() {
  return (
    <section id="specification" className="relative overflow-hidden px-6 py-24 md:px-12 md:py-40 lg:px-20">
      <div className="absolute inset-0 blueprint-grid opacity-20" />

      <div className="relative">
        <div className="mb-16">
          <div className="mb-4 font-mono-tech text-xs uppercase tracking-widest text-accent">[ 04 / Teste aberto ]</div>
          <h2 className="font-display text-5xl font-bold leading-none md:text-7xl lg:text-8xl">
            Acesso<br /><span className="text-stroke">Integral</span>
          </h2>
          <p className="mt-6 max-w-2xl leading-relaxed text-muted-foreground">
            Nesta fase de validação, todas as funções do Canonê estão liberadas gratuitamente. Sem plano, checkout, cartão ou cobrança.
          </p>
        </div>

        <div className="grid items-center gap-12 lg:grid-cols-2">
          <div className="relative flex h-80 items-end justify-center gap-1 border-b border-foreground/20 md:h-96">
            <div className="absolute inset-x-0 bottom-0 flex justify-center gap-px">
              {[...Array(10)].map((_, index) => (
                <div
                  key={index}
                  className="w-full max-w-[36px] bg-[#0f0f0f]"
                  style={{ height: `${(index + 1) * 28}px` }}
                />
              ))}
            </div>
            <div className="absolute left-0 top-4 font-mono-tech text-[10px] uppercase tracking-widest text-secondary">ACESSO INTEGRAL</div>
            <div className="absolute right-0 top-4 font-mono-tech text-[10px] text-accent">TESTE ABERTO</div>
          </div>

          <div>
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-3">
              <h3 className="font-display text-3xl font-bold">Todas as funções</h3>
              <span className="font-mono-tech text-xs uppercase text-secondary">Por tempo limitado</span>
            </div>
            <div className="mb-7 font-display text-6xl font-bold">Grátis</div>

            <div className="mb-8 grid gap-2 sm:grid-cols-3">
              {["Sem checkout", "Sem cartão", "Sem cobrança"].map((label) => (
                <div key={label} className="border border-foreground/15 px-3 py-2 text-center font-mono-tech text-[10px] uppercase tracking-wider">
                  {label}
                </div>
              ))}
            </div>

            <ul className="mb-8 grid gap-3 sm:grid-cols-2">
              {testFeatures.map((feature) => (
                <li key={feature} className="flex items-start gap-3 text-sm leading-5">
                  <span className="mt-1.5 h-1.5 w-1.5 flex-shrink-0 bg-accent" />
                  {feature}
                </li>
              ))}
            </ul>

            <Link href="/cadastro" className="material-hover clip-corner flex w-full items-center justify-center px-8 py-4 font-display text-sm font-medium uppercase tracking-wide">
              Criar conta e testar agora
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
