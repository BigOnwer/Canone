import fs from "node:fs/promises";
import path from "node:path";
import { Presentation, PresentationFile } from "@oai/artifact-tool";

const TMP_DIR = "D:\\Projetcs\\arqui-saas\\.codex-tmp\\canone-deck";
const FINAL_PPTX = "D:\\Projetcs\\arqui-saas\\Canone_Apresentacao_Socios_2026.pptx";
const LOGO_PATH = "D:\\Projetcs\\arqui-saas\\public\\canone-logo.png";

const W = 1280;
const H = 720;
const C = {
  bg: "#F5F3EF",
  paper: "#FFFFFF",
  ink: "#0F0F0F",
  muted: "#68635D",
  light: "#E5E0D9",
  accent: "#FF4D00",
  accentSoft: "#FFE2D3",
  blue: "#0066FF",
  green: "#00A36C",
  amber: "#E39A00",
  red: "#C7352A",
};

const FONT_DISPLAY = "Aptos Display";
const FONT_BODY = "Aptos";
const FONT_MONO = "Aptos Mono";

async function writeBlob(filePath, blob) {
  await fs.writeFile(filePath, new Uint8Array(await blob.arrayBuffer()));
}

async function readArrayBuffer(filePath) {
  const bytes = await fs.readFile(filePath);
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
}

function addText(slide, text, left, top, width, height, options = {}) {
  const box = slide.shapes.add({
    geometry: "textbox",
    name: options.name,
    position: { left, top, width, height },
    fill: "none",
    line: { style: "solid", fill: "none", width: 0 },
  });
  box.text = text;
  box.text.style = {
    fontSize: options.fontSize ?? 20,
    typeface: options.typeface ?? FONT_BODY,
    color: options.color ?? C.ink,
    bold: options.bold ?? false,
    italic: options.italic ?? false,
    alignment: options.alignment ?? "left",
    verticalAlignment: options.verticalAlignment ?? "top",
    autoFit: options.autoFit ?? "shrinkText",
  };
  return box;
}

function addRect(slide, left, top, width, height, options = {}) {
  return slide.shapes.add({
    geometry: options.geometry ?? "rect",
    name: options.name,
    position: { left, top, width, height },
    fill: options.fill ?? C.paper,
    line: {
      style: options.lineStyle ?? "solid",
      fill: options.lineColor ?? C.light,
      width: options.lineWidth ?? 1,
    },
    borderRadius: options.borderRadius,
    shadow: options.shadow,
  });
}

function addLine(slide, left, top, width, height, options = {}) {
  return slide.shapes.add({
    geometry: "line",
    position: { left, top, width, height },
    fill: "none",
    line: {
      style: options.style ?? "solid",
      fill: options.color ?? C.ink,
      width: options.width ?? 1,
    },
  });
}

function addDot(slide, x, y, size = 10, fill = C.accent) {
  return slide.shapes.add({
    geometry: "ellipse",
    position: { left: x, top: y, width: size, height: size },
    fill,
    line: { style: "solid", fill, width: 0 },
  });
}

function addChrome(slide, page, section) {
  addText(slide, "CANONÊ", 54, 24, 160, 24, {
    fontSize: 14,
    typeface: FONT_DISPLAY,
    bold: true,
    color: C.ink,
  });
  addText(slide, section.toUpperCase(), 920, 25, 280, 22, {
    fontSize: 11,
    typeface: FONT_MONO,
    color: C.muted,
    alignment: "right",
  });
  addLine(slide, 54, 55, 1172, 0, { color: C.light, width: 1 });
  addText(slide, String(page).padStart(2, "0"), 1170, 681, 55, 18, {
    fontSize: 11,
    typeface: FONT_MONO,
    color: C.muted,
    alignment: "right",
  });
}

function addTitle(slide, title, page, section, subtitle) {
  addChrome(slide, page, section);
  addText(slide, title, 54, 78, 1172, 62, {
    fontSize: 43,
    typeface: FONT_DISPLAY,
    bold: true,
    color: C.ink,
    autoFit: "shrinkText",
  });
  if (subtitle) {
    addText(slide, subtitle, 56, 143, 1120, 34, {
      fontSize: 18,
      color: C.muted,
    });
  }
}

function addSourceTag(slide, text) {
  addText(slide, text, 56, 647, 1070, 20, {
    fontSize: 11,
    typeface: FONT_MONO,
    color: C.muted,
  });
}

function addNotes(slide, sources, extra = "") {
  const lines = ["[Sources]", ...sources.map((source) => `- ${source}`), "[/Sources]"];
  if (extra) lines.push("", extra);
  slide.speakerNotes.textFrame.setText(lines.join("\n"));
  slide.speakerNotes.setVisible(true);
}

function addBullet(slide, left, top, width, title, body, accent = C.accent) {
  addRect(slide, left, top + 8, 7, 7, { geometry: "ellipse", fill: accent, lineColor: accent, lineWidth: 0 });
  addText(slide, title, left + 20, top, width - 20, 27, {
    fontSize: 21,
    typeface: FONT_DISPLAY,
    bold: true,
  });
  addText(slide, body, left + 20, top + 32, width - 20, 48, {
    fontSize: 16,
    color: C.muted,
  });
}

function addMetric(slide, left, top, width, value, label, note, color = C.ink) {
  addText(slide, value, left, top, width, 76, {
    fontSize: 56,
    typeface: FONT_DISPLAY,
    bold: true,
    color,
  });
  addText(slide, label, left, top + 77, width, 30, {
    fontSize: 20,
    typeface: FONT_DISPLAY,
    bold: true,
  });
  if (note) {
    addText(slide, note, left, top + 111, width, 45, {
      fontSize: 15,
      color: C.muted,
    });
  }
}

function addTableGrid(slide, left, top, colWidths, rowHeights, values, options = {}) {
  let y = top;
  for (let row = 0; row < rowHeights.length; row += 1) {
    let x = left;
    for (let col = 0; col < colWidths.length; col += 1) {
      const isHeader = row === 0;
      const isFirst = col === 0;
      const fill = isHeader ? C.ink : (row % 2 === 0 ? C.paper : "#F0ECE6");
      addRect(slide, x, y, colWidths[col], rowHeights[row], {
        fill,
        lineColor: C.light,
        lineWidth: 1,
      });
      addText(slide, values[row][col], x + 10, y + 10, colWidths[col] - 20, rowHeights[row] - 18, {
        fontSize: isHeader ? 15 : 16,
        typeface: isHeader || isFirst ? FONT_DISPLAY : FONT_BODY,
        bold: isHeader || isFirst,
        color: isHeader ? C.paper : (col === options.highlightColumn ? C.accent : C.ink),
        alignment: col === 0 ? "left" : "center",
        verticalAlignment: "middle",
      });
      x += colWidths[col];
    }
    y += rowHeights[row];
  }
}

function baseSlide(presentation, fill = C.bg) {
  const slide = presentation.slides.add();
  slide.background.fill = fill;
  return slide;
}

async function main() {
  await fs.mkdir(TMP_DIR, { recursive: true });
  await fs.mkdir(path.join(TMP_DIR, "previews"), { recursive: true });
  const logo = await readArrayBuffer(LOGO_PATH);

  const presentation = Presentation.create({ slideSize: { width: W, height: H } });

  // 01 — Capa
  {
    const slide = baseSlide(presentation);
    addRect(slide, 0, 0, W, 13, { fill: C.accent, lineColor: C.accent, lineWidth: 0 });
    addText(slide, "PLANO DE LANÇAMENTO • AGOSTO 2026", 72, 65, 520, 30, {
      fontSize: 13,
      typeface: FONT_MONO,
      color: C.muted,
      bold: true,
    });
    addRect(slide, 72, 132, 9, 390, { fill: C.accent, lineColor: C.accent, lineWidth: 0 });
    addText(slide, "Canonê", 112, 142, 600, 110, {
      fontSize: 82,
      typeface: FONT_DISPLAY,
      bold: true,
    });
    addText(slide, "O sistema operacional para\nescritórios de arquitetura", 116, 270, 610, 120, {
      fontSize: 36,
      typeface: FONT_DISPLAY,
      bold: true,
      color: C.ink,
    });
    addText(slide, "Produto, mercado, pagamentos e plano de crescimento de 90 dias", 118, 426, 590, 60, {
      fontSize: 20,
      color: C.muted,
    });
    addRect(slide, 806, 124, 350, 350, { fill: C.paper, lineColor: C.light, lineWidth: 1 });
    slide.images.add({
      blob: logo,
      contentType: "image/png",
      alt: "Símbolo laranja do Canonê",
      fit: "contain",
      position: { left: 835, top: 152, width: 292, height: 292 },
    });
    addText(slide, "DECISÃO PROPOSTA", 806, 505, 350, 22, {
      fontSize: 12,
      typeface: FONT_MONO,
      color: C.accent,
      bold: true,
      alignment: "center",
    });
    addText(slide, "Aprovar um teste de mercado de 90 dias com R$ 1.540", 805, 536, 352, 70, {
      fontSize: 23,
      typeface: FONT_DISPLAY,
      bold: true,
      alignment: "center",
    });
    addText(slide, "APRESENTAÇÃO AOS SÓCIOS", 72, 667, 350, 18, {
      fontSize: 11,
      typeface: FONT_MONO,
      color: C.muted,
    });
    addNotes(slide, [
      "Identidade visual e proposta de valor: D:\\Projetcs\\arqui-saas\\app\\components\\architecture\\Hero.tsx",
      "Logotipo: D:\\Projetcs\\arqui-saas\\public\\canone-logo.png",
    ]);
  }

  // 02 — Problema
  {
    const slide = baseSlide(presentation);
    addTitle(slide, "O escritório perde margem entre a ideia e a entrega", 2, "Tese do produto");
    addText(slide, "O trabalho fica\nfragmentado", 58, 205, 420, 132, {
      fontSize: 48,
      typeface: FONT_DISPLAY,
      bold: true,
    });
    addText(slide, "Quando informação, decisão e cobrança vivem em lugares diferentes, o sócio gerencia ruído — não o projeto.", 60, 360, 390, 105, {
      fontSize: 22,
      color: C.muted,
    });
    addRect(slide, 56, 503, 400, 94, { fill: C.ink, lineColor: C.ink, lineWidth: 0 });
    addText(slide, "A oportunidade", 78, 521, 345, 25, { fontSize: 16, typeface: FONT_MONO, color: C.accent, bold: true });
    addText(slide, "Unir operação, cliente e resultado financeiro em um único histórico.", 78, 552, 345, 35, { fontSize: 18, color: C.paper, bold: true });

    const pains = [
      ["01", "Briefings espalhados", "Formulários, mensagens e decisões sem uma fonte única."],
      ["02", "Revisões sem histórico", "Aprovações e pedidos de mudança se perdem no WhatsApp."],
      ["03", "Horas sem rentabilidade", "O custo real aparece tarde, quando a margem já foi consumida."],
      ["04", "Cobrança manual", "Parcelas, lembretes e status financeiro exigem acompanhamento paralelo."],
    ];
    pains.forEach((pain, index) => {
      const y = 190 + index * 105;
      addText(slide, pain[0], 530, y + 4, 48, 26, { fontSize: 14, typeface: FONT_MONO, color: C.accent, bold: true });
      addText(slide, pain[1], 595, y, 540, 31, { fontSize: 23, typeface: FONT_DISPLAY, bold: true });
      addText(slide, pain[2], 595, y + 37, 570, 43, { fontSize: 16, color: C.muted });
      if (index < pains.length - 1) addLine(slide, 530, y + 88, 655, 0, { color: C.light });
    });
    addNotes(slide, [
      "Hipótese de problema e funcionalidades relacionadas: D:\\Projetcs\\arqui-saas\\prisma\\schema.prisma",
      "Módulos do produto: D:\\Projetcs\\arqui-saas\\app\\components",
    ], "As dores devem ser confirmadas nas entrevistas com escritórios; não são apresentadas como pesquisa quantitativa concluída.");
  }

  // 03 — Produto
  {
    const slide = baseSlide(presentation);
    addTitle(slide, "Canonê já cobre o ciclo completo do projeto", 3, "Produto", "A base está implementada; o próximo risco é adoção, não ausência de módulos.");
    const stages = [
      ["1", "Briefar", "link público\n+ dados do cliente"],
      ["2", "Planejar", "etapas, tarefas\n+ capacidade"],
      ["3", "Executar", "horas, arquivos\n+ fornecedores"],
      ["4", "Aprovar", "portal, versões\n+ mudanças"],
      ["5", "Cobrar", "parcelas\n+ lembretes"],
      ["6", "Aprender", "saúde, margem\n+ relatório executivo"],
    ];
    const nodes = [];
    stages.forEach((stage, index) => {
      const x = 55 + index * 201;
      const node = addRect(slide, x, 240, 168, 154, {
        fill: index === 5 ? C.ink : C.paper,
        lineColor: index === 5 ? C.ink : C.light,
        lineWidth: 1,
      });
      nodes.push(node);
      addText(slide, stage[0], x + 16, 255, 30, 24, { fontSize: 14, typeface: FONT_MONO, color: C.accent, bold: true });
      addText(slide, stage[1], x + 16, 291, 136, 33, { fontSize: 23, typeface: FONT_DISPLAY, bold: true, color: index === 5 ? C.paper : C.ink });
      addText(slide, stage[2], x + 16, 335, 136, 49, { fontSize: 16, color: index === 5 ? "#D8D3CC" : C.muted });
    });
    for (let index = 0; index < nodes.length - 1; index += 1) {
      slide.shapes.connect(nodes[index], nodes[index + 1], {
        kind: "straight",
        fromSide: "right",
        toSide: "left",
        line: { style: "solid", fill: C.accent, width: 2 },
        tail: { type: "arrow", width: "sm", length: "sm" },
      });
    }
    addLine(slide, 55, 445, 1170, 0, { color: C.light });
    addText(slide, "DIFERENCIAL OPERACIONAL", 55, 474, 260, 25, { fontSize: 12, typeface: FONT_MONO, color: C.accent, bold: true });
    addText(slide, "O mesmo projeto conecta cliente, equipe, fornecedores e finanças sem duplicar cadastro.", 55, 510, 770, 60, { fontSize: 27, typeface: FONT_DISPLAY, bold: true });
    addRect(slide, 900, 475, 325, 104, { fill: C.accentSoft, lineColor: C.accent, lineWidth: 1 });
    addText(slide, "Próxima prova necessária", 922, 494, 280, 25, { fontSize: 16, typeface: FONT_DISPLAY, bold: true });
    addText(slide, "5 escritórios usando o fluxo real por 30 dias", 922, 527, 280, 41, { fontSize: 20, color: C.accent, bold: true });
    addNotes(slide, [
      "Entidades e fluxos: D:\\Projetcs\\arqui-saas\\prisma\\schema.prisma",
      "Portal do cliente: D:\\Projetcs\\arqui-saas\\app\\portal\\[token]\\page.tsx",
      "Relatório executivo: D:\\Projetcs\\arqui-saas\\app\\components\\ExecutiveReport.tsx",
      "Rentabilidade: D:\\Projetcs\\arqui-saas\\app\\lib\\profitability.ts",
    ]);
  }

  // 04 — Mercado
  {
    const slide = baseSlide(presentation);
    addTitle(slide, "O nicho brasileiro já compra software especializado", 4, "Mercado");
    addMetric(slide, 58, 208, 355, "250 mil", "profissionais ativos", "CAU/BR, panorama nacional de 2026", C.accent);
    addMetric(slide, 446, 208, 355, "50 mil", "empresas ativas", "CAU/BR, panorama nacional de 2026", C.ink);
    addLine(slide, 57, 397, 750, 0, { color: C.light });
    addText(slide, "7–9% a.a.", 58, 429, 290, 65, { fontSize: 46, typeface: FONT_DISPLAY, bold: true, color: C.blue });
    addText(slide, "faixa de crescimento indicada por estudos recentes para software de arquitetura e gestão de projetos de construção", 58, 500, 700, 70, { fontSize: 18, color: C.muted });

    addRect(slide, 850, 196, 375, 389, { fill: C.paper, lineColor: C.light, lineWidth: 1 });
    addText(slide, "PROVA DE DEMANDA", 878, 220, 320, 25, { fontSize: 12, typeface: FONT_MONO, color: C.accent, bold: true });
    addText(slide, "Concorrentes já monetizam o mesmo trabalho", 878, 257, 310, 76, { fontSize: 28, typeface: FONT_DISPLAY, bold: true });
    addLine(slide, 878, 352, 310, 0, { color: C.light });
    addText(slide, "Arquio", 878, 379, 145, 28, { fontSize: 21, typeface: FONT_DISPLAY, bold: true });
    addText(slide, "R$49–149/mês\nmercado brasileiro", 1030, 379, 155, 55, { fontSize: 16, color: C.muted, alignment: "right" });
    addLine(slide, 878, 449, 310, 0, { color: C.light });
    addText(slide, "Monograph", 878, 477, 145, 28, { fontSize: 21, typeface: FONT_DISPLAY, bold: true });
    addText(slide, "16 mil profissionais\n2 mil firmas globais", 1010, 477, 175, 55, { fontSize: 16, color: C.muted, alignment: "right" });
    addText(slide, "Conclusão: o mercado existe; a disputa será por aderência, onboarding e confiança.", 850, 609, 375, 40, { fontSize: 16, bold: true, color: C.accent });
    addSourceTag(slide, "Fontes: CAU/BR, Arquio, Monograph e estudos de mercado; links nas notas.");
    addNotes(slide, [
      "https://caubr.gov.br/fiscalizacao/",
      "https://caubr.gov.br/igeo-reune-dados-geograficos-sobre-arquitetos-empresas-e-fiscalizacao/",
      "https://arquio.com.br/",
      "https://monograph.com/",
      "https://www.wiseguyreports.com/reports/project-management-software-for-architect-market",
      "https://www.reportsanddata.com/report-detail/architecture-software-market",
      "https://www.360iresearch.com/library/intelligence/construction-project-management-software",
    ], "A faixa de 7–9% a.a. resume estimativas de categorias adjacentes; não é uma previsão específica para o Canonê.");
  }

  // 05 — Concorrência
  {
    const slide = baseSlide(presentation);
    addTitle(slide, "A vantagem precisa ser o fluxo brasileiro", 5, "Posicionamento");
    const values = [
      ["Critério", "Canonê", "Arquio", "Monograph / BQE", "PM genérico"],
      ["Ajuste ao Brasil", "alto", "alto", "baixo", "médio"],
      ["Operação de projetos", "integrada", "integrada", "muito profunda", "configurável"],
      ["Cliente no fluxo", "portal + aprovações", "clientes + chat", "varia por produto", "plugins / links"],
      ["Financeiro e margem", "nativo", "nativo", "robusto", "limitado"],
      ["Entrada", "Free", "R$49/mês", "demo / cotação", "varia"],
    ];
    addTableGrid(slide, 55, 190, [250, 225, 225, 250, 220], [50, 58, 58, 68, 58, 58], values, { highlightColumn: 1 });
    addRect(slide, 55, 572, 1170, 66, { fill: C.ink, lineColor: C.ink, lineWidth: 0 });
    addText(slide, "POSICIONAMENTO RECOMENDADO", 75, 589, 270, 20, { fontSize: 12, typeface: FONT_MONO, color: C.accent, bold: true });
    addText(slide, "Clareza operacional para estúdios brasileiros de 1–10 pessoas, com o cliente dentro do fluxo.", 365, 584, 830, 35, { fontSize: 22, typeface: FONT_DISPLAY, color: C.paper, bold: true });
    addSourceTag(slide, "Comparação baseada em páginas públicas; validar em demos antes de usar em material comercial.");
    addNotes(slide, [
      "https://arquio.com.br/",
      "https://monograph.com/",
      "https://info.bqe.com/core-architects",
      "https://www.archiofficeonline.com/archiofficehelp/Welcome.htm",
      "Recursos do Canonê: D:\\Projetcs\\arqui-saas\\app\\components e D:\\Projetcs\\arqui-saas\\prisma\\schema.prisma",
    ], "A matriz é uma leitura de posicionamento, não uma auditoria completa de funcionalidades dos concorrentes.");
  }

  // 06 — Modelo de negócio
  {
    const slide = baseSlide(presentation);
    addTitle(slide, "Freemium abre a porta; valor comprovado expande", 6, "Modelo de negócio");
    const plans = [
      ["FREE", "R$0", "2 projetos\n1 usuário\nbriefing e etapas"],
      ["PRO", "R$97", "projetos ilimitados\n5 usuários\nportal, horas e cotações"],
      ["PRO IA", "R$106", "tudo do Pro\nassistente contextual\nplanejamento e orçamento IA"],
      ["ENTERPRISE", "R$137", "usuários ilimitados\nonboarding dedicado\nSLA"],
    ];
    plans.forEach((plan, index) => {
      const x = 55 + index * 294;
      addRect(slide, x, 195, 260, 318, { fill: index === 2 ? C.ink : C.paper, lineColor: index === 2 ? C.ink : C.light, lineWidth: 1 });
      addRect(slide, x, 195, 260, 8, { fill: index === 2 ? C.accent : C.light, lineColor: index === 2 ? C.accent : C.light, lineWidth: 0 });
      addText(slide, plan[0], x + 20, 226, 220, 25, { fontSize: 12, typeface: FONT_MONO, color: C.accent, bold: true });
      addText(slide, plan[1], x + 20, 272, 220, 70, { fontSize: 48, typeface: FONT_DISPLAY, bold: true, color: index === 2 ? C.paper : C.ink });
      addText(slide, "/ mês", x + 22, 337, 100, 20, { fontSize: 14, color: index === 2 ? "#C9C4BC" : C.muted });
      addLine(slide, x + 20, 377, 220, 0, { color: index === 2 ? "#44403B" : C.light });
      addText(slide, plan[2], x + 20, 397, 220, 93, { fontSize: 17, color: index === 2 ? C.paper : C.muted });
    });
    addText(slide, "ARPA MODELO", 57, 545, 160, 20, { fontSize: 12, typeface: FONT_MONO, color: C.accent, bold: true });
    addText(slide, "R$103,70", 57, 573, 210, 45, { fontSize: 32, typeface: FONT_DISPLAY, bold: true });
    addText(slide, "mix: 60% Pro · 30% Pro IA · 10% Enterprise", 245, 581, 360, 25, { fontSize: 16, color: C.muted });
    addRect(slide, 700, 541, 525, 83, { fill: C.accentSoft, lineColor: C.accent, lineWidth: 1 });
    addText(slide, "Ponto de atenção", 720, 557, 150, 20, { fontSize: 14, typeface: FONT_MONO, color: C.accent, bold: true });
    addText(slide, "O Pro IA custa só R$9 a mais: validar custo de inferência e suporte antes de escalar.", 720, 584, 480, 30, { fontSize: 17, bold: true });
    addNotes(slide, [
      "Planos, preços e limites: D:\\Projetcs\\arqui-saas\\app\\lib\\plans.ts",
      "Interface pública de planos: D:\\Projetcs\\arqui-saas\\app\\components\\architecture\\SpecificationConsole.tsx",
    ], "ARPA é uma hipótese de mix comercial usada apenas no modelo de cenários.");
  }

  // 07 — Gateways
  {
    const slide = baseSlide(presentation);
    addTitle(slide, "O gateway transforma compra em receita recorrente", 7, "Gateways", "Ele protege dados, solicita autorização e devolve o resultado para o produto.");

    const nodes = [];
    const topNodes = [
      ["Cliente", "escolhe o plano"],
      ["Checkout", "captura dados"],
      ["Gateway / PSP", "criptografa e roteia"],
      ["Bandeira + banco", "aprova ou recusa"],
    ];
    topNodes.forEach((item, index) => {
      const x = 60 + index * 300;
      const node = addRect(slide, x, 225, 235, 112, { fill: index === 2 ? C.ink : C.paper, lineColor: index === 2 ? C.ink : C.light, lineWidth: 1 });
      nodes.push(node);
      addText(slide, item[0], x + 18, 247, 200, 30, { fontSize: 22, typeface: FONT_DISPLAY, bold: true, color: index === 2 ? C.paper : C.ink });
      addText(slide, item[1], x + 18, 286, 200, 27, { fontSize: 16, color: index === 2 ? "#C9C4BC" : C.muted });
    });
    for (let index = 0; index < nodes.length - 1; index += 1) {
      slide.shapes.connect(nodes[index], nodes[index + 1], {
        kind: "straight",
        fromSide: "right",
        toSide: "left",
        line: { style: "solid", fill: C.accent, width: 2 },
        tail: { type: "arrow", width: "sm", length: "sm" },
      });
    }

    const canone = addRect(slide, 355, 448, 260, 100, { fill: C.accentSoft, lineColor: C.accent, lineWidth: 1 });
    const access = addRect(slide, 685, 448, 260, 100, { fill: C.paper, lineColor: C.light, lineWidth: 1 });
    addText(slide, "Canonê", 375, 467, 220, 28, { fontSize: 22, typeface: FONT_DISPLAY, bold: true });
    addText(slide, "recebe o webhook", 375, 506, 220, 24, { fontSize: 16, color: C.muted });
    addText(slide, "Plano liberado", 705, 467, 220, 28, { fontSize: 22, typeface: FONT_DISPLAY, bold: true });
    addText(slide, "fatura, acesso e portal", 705, 506, 220, 24, { fontSize: 16, color: C.muted });
    slide.shapes.connect(nodes[2], canone, {
      kind: "elbow",
      fromSide: "bottom",
      toSide: "top",
      line: { style: "dashed", fill: C.blue, width: 2 },
      tail: { type: "arrow", width: "sm", length: "sm" },
    });
    slide.shapes.connect(canone, access, {
      kind: "straight",
      fromSide: "right",
      toSide: "left",
      line: { style: "solid", fill: C.green, width: 2 },
      tail: { type: "arrow", width: "sm", length: "sm" },
    });

    addText(slide, "SEGURANÇA", 60, 594, 180, 22, { fontSize: 12, typeface: FONT_MONO, color: C.accent, bold: true });
    addText(slide, "tokenização + fraude", 60, 620, 250, 24, { fontSize: 17, bold: true });
    addText(slide, "AUTORIZAÇÃO", 390, 594, 180, 22, { fontSize: 12, typeface: FONT_MONO, color: C.accent, bold: true });
    addText(slide, "aprovação em segundos", 390, 620, 250, 24, { fontSize: 17, bold: true });
    addText(slide, "RECONCILIAÇÃO", 720, 594, 180, 22, { fontSize: 12, typeface: FONT_MONO, color: C.accent, bold: true });
    addText(slide, "status + liquidação", 720, 620, 250, 24, { fontSize: 17, bold: true });
    addText(slide, "RECORRÊNCIA", 1040, 594, 180, 22, { fontSize: 12, typeface: FONT_MONO, color: C.accent, bold: true });
    addText(slide, "renovação + dunning", 1040, 620, 185, 24, { fontSize: 17, bold: true });
    addNotes(slide, [
      "https://stripe.com/br/resources/more/payment-gateways-101",
      "https://stripe.com/br/resources/more/online-payment-processing-101",
    ]);
  }

  // 08 — Stripe
  {
    const slide = baseSlide(presentation);
    addTitle(slide, "Stripe é a escolha certa para lançar — com custo monitorado", 8, "Stripe");
    addText(slide, "Por que manter", 58, 193, 370, 40, { fontSize: 29, typeface: FONT_DISPLAY, bold: true });
    addBullet(slide, 60, 252, 410, "Integração já presente", "Checkout, Billing, portal do cliente, webhooks, sincronização e cancelamento.");
    addBullet(slide, 60, 346, 410, "Menos superfície de risco", "Checkout hospedado e tokenização evitam dados sensíveis no servidor do Canonê.", C.blue);
    addBullet(slide, 60, 440, 410, "Operação recorrente", "Assinaturas, tentativas automáticas, portal e reconciliação no mesmo provedor.", C.green);

    addRect(slide, 520, 190, 705, 360, { fill: C.paper, lineColor: C.light, lineWidth: 1 });
    addText(slide, "TARIFAS PADRÃO — BRASIL", 548, 211, 640, 24, { fontSize: 12, typeface: FONT_MONO, color: C.accent, bold: true });
    addText(slide, "Cartão nacional", 548, 252, 220, 25, { fontSize: 17, bold: true });
    addText(slide, "3,99% + R$0,39", 975, 247, 215, 31, { fontSize: 22, typeface: FONT_DISPLAY, bold: true, alignment: "right" });
    addText(slide, "Stripe Billing", 548, 293, 220, 25, { fontSize: 17, bold: true });
    addText(slide, "+ 0,7% do volume", 960, 288, 230, 31, { fontSize: 22, typeface: FONT_DISPLAY, bold: true, alignment: "right" });
    addLine(slide, 548, 331, 642, 0, { color: C.light });
    addText(slide, "Plano", 548, 348, 200, 22, { fontSize: 13, typeface: FONT_MONO, color: C.muted, bold: true });
    addText(slide, "Preço", 825, 348, 150, 22, { fontSize: 13, typeface: FONT_MONO, color: C.muted, bold: true, alignment: "right" });
    addText(slide, "Líquido aprox.", 1010, 348, 180, 22, { fontSize: 13, typeface: FONT_MONO, color: C.muted, bold: true, alignment: "right" });
    const netRows = [
      ["Pro", "R$97", "R$92,06"],
      ["Pro IA", "R$106", "R$100,64"],
      ["Enterprise", "R$137", "R$130,18"],
    ];
    netRows.forEach((row, index) => {
      const y = 385 + index * 45;
      addText(slide, row[0], 548, y, 200, 25, { fontSize: 18, bold: true });
      addText(slide, row[1], 825, y, 150, 25, { fontSize: 18, alignment: "right" });
      addText(slide, row[2], 1010, y, 180, 25, { fontSize: 18, color: C.green, bold: true, alignment: "right" });
    });
    addText(slide, "Antes de impostos, chargebacks, infraestrutura e IA", 548, 523, 640, 18, { fontSize: 12, typeface: FONT_MONO, color: C.muted });

    addRect(slide, 58, 580, 1167, 62, { fill: C.ink, lineColor: C.ink, lineWidth: 0 });
    addText(slide, "CHECKLIST DE GO-LIVE", 78, 600, 220, 22, { fontSize: 12, typeface: FONT_MONO, color: C.accent, bold: true });
    addText(slide, "webhooks em produção  •  recuperação de falhas  •  termos/LGPD  •  conciliação  •  alternativa Pix se houver demanda", 320, 596, 875, 30, { fontSize: 17, color: C.paper, bold: true });
    addSourceTag(slide, "Tarifas consultadas em agosto de 2026; reconfirmar antes do lançamento.");
    addNotes(slide, [
      "https://stripe.com/br/pricing",
      "https://stripe.com/br/billing/pricing",
      "https://docs.stripe.com/billing?locale=pt-BR",
      "Integração local: D:\\Projetcs\\arqui-saas\\app\\lib\\stripe.ts e D:\\Projetcs\\arqui-saas\\app\\api\\billing",
      "Alternativa recorrente via Pix: https://docs.asaas.com/docs/pix-automatico",
      "Alternativa de checkout: https://www.mercadopago.com.br/developers/pt/docs/getting-started",
    ], "Cálculo líquido aproximado = preço menos 3,99% + R$0,39 e menos 0,7% do Billing.");
  }

  // 09 — Lançamento
  {
    const slide = baseSlide(presentation);
    addTitle(slide, "Lançar pequeno para aprender rápido", 9, "Plano de lançamento", "Três fases, cada uma com um critério de saída mensurável.");
    const phases = [
      ["01", "Beta acompanhado", "Semanas 1–2", "10 entrevistas\n5 estúdios parceiros\neventos do funil instrumentados", "Saída: 5 fluxos reais concluídos"],
      ["02", "Soft launch", "Semanas 3–6", "landing pública\nprimeiros depoimentos\nMeta + Google controlados", "Saída: ativação ≥50%"],
      ["03", "Loop de crescimento", "Semanas 7–12", "otimizar onboarding\nreferral + conteúdo\nescalar apenas vencedores", "Saída: 6 pagantes no trimestre"],
    ];
    phases.forEach((phase, index) => {
      const x = 55 + index * 403;
      addRect(slide, x, 194, 370, 360, { fill: index === 1 ? C.ink : C.paper, lineColor: index === 1 ? C.ink : C.light, lineWidth: 1 });
      addRect(slide, x, 194, 370, 8, { fill: C.accent, lineColor: C.accent, lineWidth: 0 });
      addText(slide, phase[0], x + 24, 224, 60, 25, { fontSize: 14, typeface: FONT_MONO, color: C.accent, bold: true });
      addText(slide, phase[2], x + 190, 224, 155, 25, { fontSize: 13, typeface: FONT_MONO, color: index === 1 ? "#BDB7AF" : C.muted, alignment: "right" });
      addText(slide, phase[1], x + 24, 270, 320, 44, { fontSize: 29, typeface: FONT_DISPLAY, bold: true, color: index === 1 ? C.paper : C.ink });
      addLine(slide, x + 24, 330, 320, 0, { color: index === 1 ? "#403C37" : C.light });
      addText(slide, phase[3], x + 24, 354, 320, 112, { fontSize: 18, color: index === 1 ? C.paper : C.muted });
      addRect(slide, x + 24, 480, 320, 51, { fill: index === 1 ? C.accent : C.accentSoft, lineColor: C.accent, lineWidth: 1 });
      addText(slide, phase[4], x + 37, 494, 294, 26, { fontSize: 16, bold: true, color: index === 1 ? C.paper : C.accent, alignment: "center" });
    });
    addLine(slide, 55, 596, 1170, 0, { color: C.ink, width: 1 });
    [55, 458, 861, 1225].forEach((x) => addDot(slide, x - 5, 591, 10, C.ink));
    addText(slide, "Princípio: o orçamento compra aprendizado; o produto ganha escala só depois de retenção.", 55, 618, 1170, 30, { fontSize: 20, typeface: FONT_DISPLAY, bold: true, alignment: "center" });
    addNotes(slide, [
      "Modelo operacional interno elaborado para o lançamento do Canonê.",
    ], "Metas são propostas de governança e devem ser revisadas semanalmente pelos sócios.");
  }

  // 10 — Funil
  {
    const slide = baseSlide(presentation);
    addTitle(slide, "O funil mede aprendizagem antes de medir escala", 10, "Funil de conversão", "Meta acumulada para o primeiro trimestre — paid + orgânico + indicação.");
    const funnel = [
      ["600", "VISITAS QUALIFICADAS", "tráfego pago, conteúdo e outbound", 1000, C.ink],
      ["60", "CADASTROS", "10% das visitas", 860, "#3E3A35"],
      ["30", "ATIVAÇÕES", "50% criam projeto + 1 fluxo real", 720, "#6F3B24"],
      ["6", "PAGANTES", "20% das ativações", 580, C.accent],
      ["5", "RETIDOS D30", "≥80% dos pagantes", 440, C.green],
    ];
    funnel.forEach((row, index) => {
      const y = 196 + index * 82;
      const x = (W - row[3]) / 2;
      addRect(slide, x, y, row[3], 62, { fill: row[4], lineColor: row[4], lineWidth: 0 });
      addText(slide, row[0], x + 20, y + 10, 105, 38, { fontSize: 29, typeface: FONT_DISPLAY, bold: true, color: C.paper });
      addText(slide, row[1], x + 135, y + 15, 325, 28, { fontSize: 18, typeface: FONT_MONO, bold: true, color: C.paper });
      addText(slide, row[2], x + row[3] - 380, y + 15, 350, 28, { fontSize: 16, color: C.paper, alignment: "right" });
    });
    addText(slide, "MÉTRICA-NORTE DO TRIMESTRE", 55, 624, 280, 22, { fontSize: 12, typeface: FONT_MONO, color: C.accent, bold: true });
    addText(slide, "30 estúdios ativados · 6 pagantes · CAC total ≤ R$250", 344, 618, 820, 34, { fontSize: 24, typeface: FONT_DISPLAY, bold: true });
    addNotes(slide, [
      "Modelo interno de funil. As taxas são metas de teste, não benchmarks históricos do Canonê.",
    ], "Definição de ativação: criar um projeto e concluir ao menos um fluxo de valor (briefing, aprovação, horas ou cobrança).");
  }

  // 11 — Tráfego
  {
    const slide = baseSlide(presentation);
    addTitle(slide, "R$500 por mês exige concentração, não pulverização", 11, "Aquisição");
    addText(slide, "DIVISÃO MENSAL", 55, 190, 250, 22, { fontSize: 12, typeface: FONT_MONO, color: C.accent, bold: true });
    const totalBarX = 55;
    const totalBarY = 226;
    const totalBarW = 560;
    addRect(slide, totalBarX, totalBarY, totalBarW * 0.5, 56, { fill: C.accent, lineColor: C.accent, lineWidth: 0 });
    addRect(slide, totalBarX + totalBarW * 0.5, totalBarY, totalBarW * 0.3, 56, { fill: C.blue, lineColor: C.blue, lineWidth: 0 });
    addRect(slide, totalBarX + totalBarW * 0.8, totalBarY, totalBarW * 0.2, 56, { fill: C.ink, lineColor: C.ink, lineWidth: 0 });
    addText(slide, "R$250 Meta", 70, 241, 245, 25, { fontSize: 17, bold: true, color: C.paper });
    addText(slide, "R$150 Google", 352, 241, 170, 25, { fontSize: 17, bold: true, color: C.paper });
    addText(slide, "R$100 reserva", 510, 241, 100, 25, { fontSize: 14, bold: true, color: C.paper, alignment: "right" });

    addText(slide, "Pago", 55, 323, 520, 40, { fontSize: 30, typeface: FONT_DISPLAY, bold: true });
    addBullet(slide, 57, 378, 540, "Meta Ads", "1 campanha de prospecção, 2 criativos de dor/demo; retargeting só com audiência suficiente.");
    addBullet(slide, 57, 470, 540, "Google Search", "Correspondência exata/frase para intenção alta; negativas e landing específica.", C.blue);
    addBullet(slide, 57, 562, 540, "Reserva", "Liberar na semana 3 para o canal vencedor — ou usar em criativo/landing.", C.ink);

    addLine(slide, 650, 190, 0, 430, { color: C.light });
    addText(slide, "Orgânico", 700, 190, 480, 40, { fontSize: 30, typeface: FONT_DISPLAY, bold: true });
    addText(slide, "O canal que reduz CAC com o tempo", 700, 232, 480, 26, { fontSize: 17, color: C.muted });
    const organic = [
      ["2×/semana", "demonstração curta de uma dor real"],
      ["2×/mês", "página SEO de intenção comercial"],
      ["10/semana", "contatos personalizados com estúdios"],
      ["1×/mês", "demo ao vivo, parceria ou comunidade"],
    ];
    organic.forEach((item, index) => {
      const y = 303 + index * 78;
      addText(slide, item[0], 700, y, 145, 25, { fontSize: 15, typeface: FONT_MONO, color: C.accent, bold: true });
      addText(slide, item[1], 855, y - 2, 325, 48, { fontSize: 20, typeface: FONT_DISPLAY, bold: true });
      if (index < organic.length - 1) addLine(slide, 700, y + 55, 480, 0, { color: C.light });
    });
    addText(slide, "Instrumentar: visit → signup → project_created → checkout_started → subscription_active", 700, 611, 480, 34, { fontSize: 14, typeface: FONT_MONO, color: C.muted });
    addNotes(slide, [
      "https://www.facebook.com/business/ads/pricing",
      "https://developers.google.com/search/docs/fundamentals/seo-starter-guide",
      "https://developers.google.com/search/docs/essentials",
    ], "A divisão de R$500 segue a solicitação: R$250 Meta, R$150 Google e R$100 de reserva.");
  }

  // 12 — Investimento
  {
    const slide = baseSlide(presentation);
    addTitle(slide, "O teste de 90 dias custa R$1.540 em caixa", 12, "Investimento");
    slide.charts.add("bar", {
      position: { left: 55, top: 190, width: 650, height: 415 },
      categories: ["Mês 1", "Mês 2", "Mês 3"],
      series: [
        { name: "Meta Ads", values: [250, 250, 250], fill: C.accent },
        { name: "Google Ads", values: [150, 150, 150], fill: C.blue },
        { name: "Reserva", values: [100, 100, 100], fill: C.ink },
        { name: "Domínio", values: [40, 0, 0], fill: C.green },
      ],
      barOptions: { direction: "column", grouping: "stacked", gapWidth: 55 },
      hasLegend: true,
      legend: { position: "bottom", overlay: false, textStyle: { fontSize: 13, fill: C.muted } },
      xAxis: { textStyle: { fontSize: 14, fill: C.ink }, line: { style: "solid", fill: C.light, width: 1 } },
      yAxis: { min: 0, max: 600, majorUnit: 100, textStyle: { fontSize: 12, fill: C.muted }, majorGridlines: { style: "solid", fill: C.light, width: 1 }, line: { style: "solid", fill: C.bg, width: 0 } },
      chartFill: C.bg,
      chartLine: { style: "solid", fill: C.bg, width: 0 },
      plotAreaFill: C.bg,
      plotAreaLine: { style: "solid", fill: C.bg, width: 0 },
    });

    addRect(slide, 760, 190, 465, 132, { fill: C.ink, lineColor: C.ink, lineWidth: 0 });
    addText(slide, "TOTAL 90 DIAS", 785, 214, 210, 23, { fontSize: 12, typeface: FONT_MONO, color: C.accent, bold: true });
    addText(slide, "R$1.540", 785, 252, 300, 56, { fontSize: 46, typeface: FONT_DISPLAY, color: C.paper, bold: true });

    addRect(slide, 760, 346, 465, 92, { fill: C.paper, lineColor: C.light, lineWidth: 1 });
    addText(slide, "R$40", 784, 367, 100, 38, { fontSize: 28, typeface: FONT_DISPLAY, bold: true, color: C.green });
    addText(slide, "domínio .com.br no mês 1\n(renovação anual)", 905, 361, 280, 55, { fontSize: 17, color: C.muted });

    addRect(slide, 760, 462, 465, 143, { fill: C.accentSoft, lineColor: C.accent, lineWidth: 1 });
    addText(slide, "NÃO INCLUÍDO", 784, 483, 200, 22, { fontSize: 12, typeface: FONT_MONO, color: C.accent, bold: true });
    addText(slide, "Horas dos sócios, jurídico/contábil e consumo variável de hospedagem, banco, e-mail e IA.", 784, 516, 405, 72, { fontSize: 18, bold: true });
    addText(slide, "Mês 1: R$540  •  Mês 2: R$500  •  Mês 3: R$500", 55, 621, 650, 25, { fontSize: 18, typeface: FONT_DISPLAY, bold: true });
    addSourceTag(slide, "Domínio .br: valor normal de manutenção de R$40/ano segundo Registro.br.");
    addNotes(slide, [
      "https://registro.br/dominio/processo-de-liberacao/ofertas/",
      "Orçamento de mídia informado pelo usuário: R$250 Meta + R$150 Google + R$100 reserva por mês.",
    ], "Infraestrutura não foi estimada porque contratos, créditos, uso e volumes atuais não foram informados.");
  }

  // 13 — Crescimento
  {
    const slide = baseSlide(presentation);
    addTitle(slide, "Escala só começa quando retenção sustenta aquisição", 13, "Cenários de crescimento");
    const months = Array.from({ length: 13 }, (_, index) => `M${index}`);
    const seriesFor = (rate) => months.map((_, index) => Number((10 * ((1 + rate) ** index)).toFixed(1)));
    slide.charts.add("line", {
      position: { left: 55, top: 182, width: 700, height: 410 },
      categories: months,
      series: [
        { name: "Conservador 8%", values: seriesFor(0.08), line: { style: "solid", fill: C.muted, width: 3 }, marker: { symbol: "circle", size: 5 } },
        { name: "Base 15%", values: seriesFor(0.15), line: { style: "solid", fill: C.blue, width: 4 }, marker: { symbol: "circle", size: 5 } },
        { name: "Agressivo 25%", values: seriesFor(0.25), line: { style: "solid", fill: C.accent, width: 4 }, marker: { symbol: "circle", size: 5 } },
      ],
      hasLegend: true,
      legend: { position: "bottom", overlay: false, textStyle: { fontSize: 13, fill: C.muted } },
      xAxis: { textStyle: { fontSize: 11, fill: C.muted }, line: { style: "solid", fill: C.light, width: 1 } },
      yAxis: { min: 0, max: 160, majorUnit: 20, title: { text: "contas pagantes", textStyle: { fontSize: 12, fill: C.muted } }, textStyle: { fontSize: 11, fill: C.muted }, majorGridlines: { style: "solid", fill: C.light, width: 1 }, line: { style: "solid", fill: C.bg, width: 0 } },
      chartFill: C.bg,
      chartLine: { style: "solid", fill: C.bg, width: 0 },
      plotAreaFill: C.bg,
      plotAreaLine: { style: "solid", fill: C.bg, width: 0 },
    });

    const scenarios = [
      ["8% líquido/mês", "25 contas", "MRR ≈ R$2,6 mil", C.muted],
      ["15% líquido/mês", "54 contas", "MRR ≈ R$5,6 mil", C.blue],
      ["25% líquido/mês", "146 contas", "MRR ≈ R$15,1 mil", C.accent],
    ];
    scenarios.forEach((item, index) => {
      const y = 190 + index * 128;
      addRect(slide, 810, y, 415, 103, { fill: C.paper, lineColor: item[3], lineWidth: 2 });
      addText(slide, item[0], 833, y + 17, 180, 22, { fontSize: 13, typeface: FONT_MONO, color: item[3], bold: true });
      addText(slide, item[1], 833, y + 48, 170, 35, { fontSize: 27, typeface: FONT_DISPLAY, bold: true });
      addText(slide, item[2], 1003, y + 54, 195, 28, { fontSize: 17, bold: true, alignment: "right" });
    });
    addRect(slide, 810, 574, 415, 65, { fill: C.ink, lineColor: C.ink, lineWidth: 0 });
    addText(slide, "GATES", 830, 589, 70, 20, { fontSize: 12, typeface: FONT_MONO, color: C.accent, bold: true });
    addText(slide, "CAC ≤250  •  payback ≤3m  •  retenção D30 ≥80%", 910, 585, 290, 39, { fontSize: 15, color: C.paper, bold: true, alignment: "right" });
    addText(slide, "Hipóteses: início com 10 contas pagantes · ARPA R$103,70 · crescimento líquido após churn.", 55, 615, 700, 34, { fontSize: 14, typeface: FONT_MONO, color: C.muted });
    addNotes(slide, [
      "Cenários internos calculados a partir de 10 contas, ARPA de R$103,70 e crescimento líquido mensal de 8%, 15% ou 25%.",
      "Contexto de categoria: https://www.wiseguyreports.com/reports/project-management-software-for-architect-market",
      "Contexto de categoria: https://www.reportsanddata.com/report-detail/architecture-software-market",
      "Contexto de categoria: https://www.360iresearch.com/library/intelligence/construction-project-management-software",
    ], "Os cenários não constituem previsão financeira. Crescimento líquido significa novas contas menos cancelamentos.");
  }

  // 14 — Decisão
  {
    const slide = baseSlide(presentation, C.ink);
    addRect(slide, 0, 0, W, 13, { fill: C.accent, lineColor: C.accent, lineWidth: 0 });
    addText(slide, "CANONÊ / DECISÃO DOS SÓCIOS", 62, 50, 430, 24, { fontSize: 13, typeface: FONT_MONO, color: C.accent, bold: true });
    addText(slide, "Validar antes de escalar", 62, 103, 950, 78, { fontSize: 58, typeface: FONT_DISPLAY, color: C.paper, bold: true });
    addText(slide, "Aprovar agora", 62, 225, 300, 35, { fontSize: 27, typeface: FONT_DISPLAY, color: C.paper, bold: true });
    addText(slide, "R$1.540 para 90 dias\nregistro do domínio\nStripe em produção\nmetas e rito semanal", 62, 282, 300, 146, { fontSize: 19, color: "#D1CBC3" });
    addLine(slide, 400, 222, 0, 260, { color: "#3A3631" });
    addText(slide, "Definir responsáveis", 445, 225, 330, 35, { fontSize: 27, typeface: FONT_DISPLAY, color: C.paper, bold: true });
    addText(slide, "Produto & onboarding\nGrowth & entrevistas\nFinanceiro, legal & pagamentos\nMétricas & reunião semanal", 445, 282, 330, 146, { fontSize: 19, color: "#D1CBC3" });
    addLine(slide, 815, 222, 0, 260, { color: "#3A3631" });
    addText(slide, "Próximos 7 dias", 860, 225, 340, 35, { fontSize: 27, typeface: FONT_DISPLAY, color: C.paper, bold: true });
    addText(slide, "1. Recrutar 5 design partners\n2. Instrumentar eventos do funil\n3. Fechar checklist Stripe/LGPD\n4. Publicar calendário de conteúdo", 860, 282, 340, 146, { fontSize: 19, color: "#D1CBC3" });

    addRect(slide, 62, 535, 1138, 103, { fill: C.accent, lineColor: C.accent, lineWidth: 0 });
    addText(slide, "REGRA DE ESCALA", 88, 557, 180, 21, { fontSize: 12, typeface: FONT_MONO, color: C.paper, bold: true });
    addText(slide, "Se atingirmos 6 pagantes, retenção ≥80% e CAC ≤R$250, subir mídia para R$1.000/mês. Caso contrário, corrigir posicionamento e onboarding.", 285, 552, 885, 62, { fontSize: 20, typeface: FONT_DISPLAY, color: C.paper, bold: true });
    addText(slide, "14", 1150, 680, 50, 18, { fontSize: 11, typeface: FONT_MONO, color: "#8A847C", alignment: "right" });
    addNotes(slide, [
      "Síntese e recomendação baseadas no plano de 90 dias apresentado neste deck.",
    ]);
  }

  for (const [index, slide] of presentation.slides.items.entries()) {
    const stem = `slide-${String(index + 1).padStart(2, "0")}`;
    await writeBlob(path.join(TMP_DIR, "previews", `${stem}.png`), await presentation.export({ slide, format: "png", scale: 1 }));
    await fs.writeFile(path.join(TMP_DIR, "previews", `${stem}.layout.json`), await (await slide.export({ format: "layout" })).text());
  }

  const montage = await presentation.export({ format: "webp", montage: true, scale: 1 });
  await writeBlob(path.join(TMP_DIR, "deck-montage.webp"), montage);
  const inspection = await presentation.inspect({ kind: "slide,textbox,shape,image,chart,notes", maxChars: 30000 });
  await fs.writeFile(path.join(TMP_DIR, "inspection.ndjson"), inspection.ndjson);

  const pptx = await PresentationFile.exportPptx(presentation);
  await pptx.save(FINAL_PPTX);
  console.log(`Saved ${FINAL_PPTX}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
