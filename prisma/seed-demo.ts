import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../app/generated/prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
});

const DEMO_SLUG = "atelier-norte-demo";
const DEMO_PASSWORD = "CanoneDemo2026!";

const days = (offset: number, hour = 12) => {
  const date = new Date();
  date.setHours(hour, 0, 0, 0);
  date.setDate(date.getDate() + offset);
  return date;
};

const weekStart = () => {
  const date = new Date();
  const day = date.getDay();
  date.setDate(date.getDate() - (day === 0 ? 6 : day - 1));
  date.setHours(12, 0, 0, 0);
  return date;
};

async function main() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL não configurada.");

  const password = await bcrypt.hash(DEMO_PASSWORD, 12);

  await prisma.$transaction(async (tx) => {
    await tx.studio.deleteMany({
      where: { OR: [{ id: "demo-studio-premium" }, { slug: DEMO_SLUG }] },
    });

    const people = [
      { id: "demo-user-marina", name: "Marina Albuquerque", email: "marina@demo.canone.com", role: "ADMIN" as const, hourlyCost: 95, billableRate: 280, capacity: 40 },
      { id: "demo-user-lucas", name: "Lucas Mendes", email: "lucas@demo.canone.com", role: "ARQUITETO" as const, hourlyCost: 72, billableRate: 220, capacity: 40 },
      { id: "demo-user-beatriz", name: "Beatriz Costa", email: "beatriz@demo.canone.com", role: "DESIGNER" as const, hourlyCost: 58, billableRate: 185, capacity: 36 },
      { id: "demo-user-rafael", name: "Rafael Lima", email: "rafael@demo.canone.com", role: "ESTAGIARIO" as const, hourlyCost: 28, billableRate: 95, capacity: 30 },
    ];

    const users = [];
    for (const person of people) {
      const user = await tx.user.upsert({
        where: { email: person.email },
        update: { name: person.name, password, role: person.role, emailVerified: new Date() },
        create: {
          id: person.id,
          name: person.name,
          email: person.email,
          password,
          role: person.role,
          emailVerified: new Date(),
        },
      });
      await tx.studioMember.deleteMany({ where: { userId: user.id } });
      users.push({ ...person, id: user.id });
    }

    const [marina, lucas, beatriz, rafael] = users;

    const studio = await tx.studio.create({
      data: {
        id: "demo-studio-premium",
        name: "Atelier Norte Arquitetura",
        slug: DEMO_SLUG,
        plan: "enterprise",
        approvalThreshold: 25_000,
        members: {
          create: users.map((user) => ({
            userId: user.id,
            role: user.role,
            hourlyCost: user.hourlyCost,
            billableRate: user.billableRate,
            weeklyCapacityHours: user.capacity,
          })),
        },
        subscription: {
          create: {
            stripeCustomerId: "cus_demo_canone_premium",
            stripePriceId: "price_demo_enterprise",
            plan: "enterprise",
            status: "ACTIVE",
            currentPeriodStart: days(-12),
            currentPeriodEnd: days(18),
          },
        },
      },
    });

    const residence = await tx.project.create({
      data: {
        id: "demo-projeto-residencia-aurora",
        studioId: studio.id,
        name: "Residência Aurora",
        clientName: "Camila e André Vasconcelos",
        clientEmail: "camila.vasconcelos@example.com",
        clientPhone: "(11) 98888-4102",
        type: "residencial",
        status: "EXECUTIVO",
        progress: 72,
        budget: 485_000,
        spent: 286_400,
        area: 438,
        address: "Alphaville, Santana de Parnaíba — SP",
        startDate: days(-96),
        endDate: days(74),
        description: "Residência contemporânea com integração total das áreas sociais, paisagismo tropical e soluções passivas de conforto térmico.",
        tags: ["Residencial", "Alto padrão", "Sustentabilidade"],
        members: {
          create: [
            { userId: marina.id, permission: "MANAGER" },
            { userId: lucas.id, permission: "EDITOR" },
            { userId: beatriz.id, permission: "EDITOR" },
            { userId: rafael.id, permission: "VIEWER" },
          ],
        },
        briefing: {
          create: {
            data: {
              pessoas: "Casal e dois filhos",
              pets: "Um cachorro de porte médio",
              lifestyle: "Recebem amigos aos finais de semana e valorizam integração com o jardim",
              estilo: "Contemporâneo brasileiro, madeira natural e pedra",
              cores: "Tons terrosos, verde oliva e off-white",
              ambientes: ["Suíte master", "2 suítes", "Home office", "Espaço gourmet", "Piscina"],
              prioridades: "Área social integrada e iluminação natural",
              budget_range: "R$ 1,8 mi a R$ 2,2 mi",
              prazo_projeto: "10 meses",
              expectativas: "Reunião quinzenal e aprovações pelo portal",
            },
          },
        },
        clientToken: { create: { token: "demo-portal-residencia-aurora", active: true, expiresAt: days(90) } },
      },
    });

    const residenceStages = [
      { id: "demo-aurora-briefing", name: "Briefing", status: "APROVADO" as const, progress: 100, order: 1, estimatedHours: 12, startDate: days(-96), endDate: days(-88), dependsOnIds: [] as string[] },
      { id: "demo-aurora-estudo", name: "Estudo Preliminar", status: "APROVADO" as const, progress: 100, order: 2, estimatedHours: 56, startDate: days(-87), endDate: days(-58), dependsOnIds: ["demo-aurora-briefing"] },
      { id: "demo-aurora-anteprojeto", name: "Anteprojeto", status: "APROVADO" as const, progress: 100, order: 3, estimatedHours: 92, startDate: days(-57), endDate: days(-20), dependsOnIds: ["demo-aurora-estudo"] },
      { id: "demo-aurora-executivo", name: "Projeto Executivo", status: "APROVACAO" as const, progress: 78, order: 4, estimatedHours: 148, startDate: days(-19), endDate: days(22), dependsOnIds: ["demo-aurora-anteprojeto"] },
      { id: "demo-aurora-interiores", name: "Detalhamento de Interiores", status: "EM_ANDAMENTO" as const, progress: 42, order: 5, estimatedHours: 104, startDate: days(8), endDate: days(48), dependsOnIds: ["demo-aurora-anteprojeto"] },
      { id: "demo-aurora-obra", name: "Acompanhamento de Obra", status: "PENDENTE" as const, progress: 0, order: 6, estimatedHours: 120, startDate: days(49), endDate: days(170), dependsOnIds: ["demo-aurora-executivo", "demo-aurora-interiores"] },
    ];
    await tx.stage.createMany({ data: residenceStages.map((stage) => ({ ...stage, projectId: residence.id })) });

    await tx.deliverable.createMany({
      data: [
        { id: "demo-del-aurora-layout", stageId: "demo-aurora-executivo", name: "Planta de layout executivo", done: true },
        { id: "demo-del-aurora-eletrica", stageId: "demo-aurora-executivo", name: "Planta elétrica e iluminação", done: true },
        { id: "demo-del-aurora-hidraulica", stageId: "demo-aurora-executivo", name: "Compatibilização hidráulica", done: false },
        { id: "demo-del-aurora-marcenaria", stageId: "demo-aurora-interiores", name: "Detalhamento de marcenaria", done: false },
        { id: "demo-del-aurora-materiais", stageId: "demo-aurora-interiores", name: "Caderno de materiais", done: true },
      ],
    });

    await tx.stageFile.createMany({
      data: [
        { stageId: "demo-aurora-executivo", deliverableId: "demo-del-aurora-layout", uploadedById: lucas.id, name: "Aurora_Planta_Executiva_R03.pdf", url: "https://example.com/demo/aurora-planta-r03.pdf", size: 4_820_000, mimeType: "application/pdf", description: "Planta executiva consolidada para aprovação", version: 3, approvalStatus: "PENDING", visibleToClient: true, createdAt: days(-2) },
        { stageId: "demo-aurora-executivo", deliverableId: "demo-del-aurora-eletrica", uploadedById: lucas.id, name: "Aurora_Eletrica_R02.pdf", url: "https://example.com/demo/aurora-eletrica-r02.pdf", size: 3_140_000, mimeType: "application/pdf", description: "Pontos elétricos e cenas de iluminação", version: 2, approvalStatus: "APPROVED", visibleToClient: true, reviewedAt: days(-5), createdAt: days(-8) },
        { stageId: "demo-aurora-interiores", deliverableId: "demo-del-aurora-materiais", uploadedById: beatriz.id, name: "Moodboard_Area_Social.jpg", url: "https://example.com/demo/moodboard-aurora.jpg", size: 2_080_000, mimeType: "image/jpeg", description: "Paleta de materiais e referências", version: 1, approvalStatus: "APPROVED", visibleToClient: true, reviewedAt: days(-4), createdAt: days(-9) },
      ],
    });

    await tx.comment.createMany({
      data: [
        { projectId: residence.id, stageId: "demo-aurora-executivo", userId: marina.id, content: "Compatibilização estrutural concluída. Aguardando apenas a revisão final da hidráulica.", createdAt: days(-3, 10) },
        { projectId: residence.id, stageId: "demo-aurora-interiores", userId: beatriz.id, content: "Cliente aprovou a paleta de materiais. Próximo passo: detalhar marcenaria da área gourmet.", createdAt: days(-2, 16) },
      ],
    });

    await tx.stageTask.create({
      data: {
        projectId: residence.id,
        stageId: "demo-aurora-executivo",
        title: "Revisar interferências da climatização",
        description: "Conferir forro da área social e shafts técnicos.",
        status: "IN_PROGRESS",
        priority: "HIGH",
        dueDate: days(3),
        assignedToId: lucas.id,
        checklist: { create: [
          { label: "Conferir cortes", completed: true, order: 1 },
          { label: "Validar com engenharia", completed: true, order: 2 },
          { label: "Atualizar prancha A-14", completed: false, order: 3 },
        ] },
      },
    });
    await tx.stageTask.create({ data: { projectId: residence.id, stageId: "demo-aurora-interiores", title: "Finalizar detalhamento da cozinha", status: "TODO", priority: "MEDIUM", dueDate: days(7), assignedToId: beatriz.id } });

    const clinic = await tx.project.create({
      data: {
        id: "demo-projeto-clinica-lumina",
        studioId: studio.id,
        name: "Clínica Lumina",
        clientName: "Dra. Helena Martins",
        clientEmail: "helena.martins@example.com",
        type: "comercial",
        status: "ANTEPROJETO",
        progress: 48,
        budget: 268_000,
        spent: 91_700,
        area: 312,
        address: "Vila Madalena, São Paulo — SP",
        startDate: days(-52),
        endDate: days(58),
        description: "Clínica de dermatologia com experiência acolhedora, fluxos separados e forte identidade de marca.",
        tags: ["Saúde", "Comercial", "Interiores"],
        members: { create: [
          { userId: marina.id, permission: "MANAGER" },
          { userId: beatriz.id, permission: "EDITOR" },
          { userId: rafael.id, permission: "EDITOR" },
        ] },
        clientToken: { create: { token: "demo-portal-clinica-lumina", active: true, expiresAt: days(60) } },
      },
    });
    await tx.stage.createMany({ data: [
      { id: "demo-lumina-briefing", projectId: clinic.id, name: "Briefing e Programa", status: "APROVADO", progress: 100, order: 1, estimatedHours: 18, startDate: days(-52), endDate: days(-43), dependsOnIds: [] },
      { id: "demo-lumina-conceito", projectId: clinic.id, name: "Conceito e Identidade", status: "APROVADO", progress: 100, order: 2, estimatedHours: 44, startDate: days(-42), endDate: days(-22), dependsOnIds: ["demo-lumina-briefing"] },
      { id: "demo-lumina-anteprojeto", projectId: clinic.id, name: "Anteprojeto", status: "EM_ANDAMENTO", progress: 62, order: 3, estimatedHours: 76, startDate: days(-21), endDate: days(9), dependsOnIds: ["demo-lumina-conceito"] },
      { id: "demo-lumina-executivo", projectId: clinic.id, name: "Projeto Executivo", status: "PENDENTE", progress: 0, order: 4, estimatedHours: 112, startDate: days(10), endDate: days(45), dependsOnIds: ["demo-lumina-anteprojeto"] },
    ] });
    await tx.deliverable.createMany({ data: [
      { stageId: "demo-lumina-anteprojeto", name: "Layout humanizado", done: true },
      { stageId: "demo-lumina-anteprojeto", name: "Estudo de fluxos", done: true },
      { stageId: "demo-lumina-anteprojeto", name: "Perspectivas da recepção", done: false },
    ] });

    const apartment = await tx.project.create({
      data: {
        id: "demo-projeto-apartamento-jardins",
        studioId: studio.id,
        name: "Apartamento Jardins",
        clientName: "Felipe Nogueira",
        clientEmail: "felipe.nogueira@example.com",
        type: "interiores",
        status: "OBRA",
        progress: 88,
        budget: 195_000,
        spent: 171_500,
        area: 186,
        address: "Jardins, São Paulo — SP",
        startDate: days(-142),
        endDate: days(24),
        description: "Reforma completa com integração da cozinha, marcenaria sob medida e curadoria de mobiliário brasileiro.",
        tags: ["Interiores", "Reforma", "Marcenaria"],
        members: { create: [
          { userId: marina.id, permission: "MANAGER" },
          { userId: lucas.id, permission: "EDITOR" },
          { userId: beatriz.id, permission: "EDITOR" },
        ] },
      },
    });
    await tx.stage.createMany({ data: [
      { id: "demo-jardins-levantamento", projectId: apartment.id, name: "Levantamento", status: "APROVADO", progress: 100, order: 1, estimatedHours: 12, startDate: days(-142), endDate: days(-136), dependsOnIds: [] },
      { id: "demo-jardins-interiores", projectId: apartment.id, name: "Projeto de Interiores", status: "APROVADO", progress: 100, order: 2, estimatedHours: 118, startDate: days(-135), endDate: days(-72), dependsOnIds: ["demo-jardins-levantamento"] },
      { id: "demo-jardins-marcenaria", projectId: apartment.id, name: "Detalhamento de Marcenaria", status: "APROVADO", progress: 100, order: 3, estimatedHours: 72, startDate: days(-71), endDate: days(-38), dependsOnIds: ["demo-jardins-interiores"] },
      { id: "demo-jardins-obra", projectId: apartment.id, name: "Acompanhamento de Obra", status: "EM_ANDAMENTO", progress: 76, order: 4, estimatedHours: 96, startDate: days(-37), endDate: days(24), dependsOnIds: ["demo-jardins-marcenaria"] },
    ] });

    const office = await tx.project.create({
      data: {
        id: "demo-projeto-sede-orbita",
        studioId: studio.id,
        name: "Sede Órbita Tech",
        clientName: "Órbita Tecnologia",
        clientEmail: "facilities@orbita.example.com",
        type: "corporativo",
        status: "CONCEITO",
        progress: 27,
        budget: 620_000,
        spent: 74_300,
        area: 980,
        address: "Pinheiros, São Paulo — SP",
        startDate: days(-28),
        endDate: days(126),
        description: "Novo escritório híbrido para 110 pessoas, com áreas colaborativas, cabines acústicas e auditório flexível.",
        tags: ["Corporativo", "Workplace", "LEED"],
        members: { create: [
          { userId: marina.id, permission: "MANAGER" },
          { userId: lucas.id, permission: "EDITOR" },
          { userId: rafael.id, permission: "EDITOR" },
        ] },
      },
    });
    await tx.stage.createMany({ data: [
      { id: "demo-orbita-briefing", projectId: office.id, name: "Workplace Strategy", status: "APROVADO", progress: 100, order: 1, estimatedHours: 32, startDate: days(-28), endDate: days(-14), dependsOnIds: [] },
      { id: "demo-orbita-conceito", projectId: office.id, name: "Conceito", status: "EM_ANDAMENTO", progress: 58, order: 2, estimatedHours: 68, startDate: days(-13), endDate: days(16), dependsOnIds: ["demo-orbita-briefing"] },
      { id: "demo-orbita-anteprojeto", projectId: office.id, name: "Anteprojeto", status: "PENDENTE", progress: 0, order: 3, estimatedHours: 126, startDate: days(17), endDate: days(58), dependsOnIds: ["demo-orbita-conceito"] },
      { id: "demo-orbita-executivo", projectId: office.id, name: "Executivo e Compatibilização", status: "PENDENTE", progress: 0, order: 4, estimatedHours: 190, startDate: days(59), endDate: days(112), dependsOnIds: ["demo-orbita-anteprojeto"] },
    ] });

    const timeEntries = [
      [residence.id, "demo-aurora-executivo", marina.id, -1, 3.5, "Revisão executiva e alinhamento com engenharias", true, "Coordenação", 95, 280],
      [residence.id, "demo-aurora-executivo", lucas.id, -1, 7.5, "Compatibilização de climatização e forro", true, "Projeto Executivo", 72, 220],
      [residence.id, "demo-aurora-interiores", beatriz.id, -2, 6, "Detalhamento da cozinha e área gourmet", true, "Interiores", 58, 185],
      [residence.id, "demo-aurora-executivo", rafael.id, -2, 5, "Atualização de pranchas e carimbos", true, "Documentação", 28, 95],
      [clinic.id, "demo-lumina-anteprojeto", beatriz.id, -1, 5.5, "Perspectivas da recepção e consultórios", true, "Visualização 3D", 58, 185],
      [clinic.id, "demo-lumina-anteprojeto", rafael.id, -3, 4, "Estudo de fluxos e acessibilidade", true, "Anteprojeto", 28, 95],
      [apartment.id, "demo-jardins-obra", lucas.id, -2, 4.5, "Visita técnica e conferência de marcenaria", true, "Obra", 72, 220],
      [apartment.id, "demo-jardins-obra", marina.id, -5, 2, "Reunião de obra com cliente", true, "Coordenação", 95, 280],
      [office.id, "demo-orbita-conceito", lucas.id, -1, 6.5, "Estudo de ocupação e layout", true, "Conceito", 72, 220],
      [office.id, "demo-orbita-conceito", marina.id, -4, 3, "Workshop de conceito com diretoria", true, "Reunião", 95, 280],
      [office.id, "demo-orbita-conceito", rafael.id, -4, 4, "Pesquisa de referências e mobiliário", false, "Pesquisa", 28, 0],
    ] as const;
    await tx.timeEntry.createMany({ data: timeEntries.map(([projectId, stageId, userId, offset, hours, description, billable, category, hourlyCost, billableRate]) => ({ projectId, stageId, userId, date: days(offset, 9), hours, description, billable, category, hourlyCost, billableRate })) });

    const monday = weekStart();
    await tx.plannedAllocation.createMany({ data: [
      { stageId: "demo-aurora-executivo", userId: lucas.id, weekStart: monday, plannedHours: 24 },
      { stageId: "demo-aurora-interiores", userId: beatriz.id, weekStart: monday, plannedHours: 20 },
      { stageId: "demo-lumina-anteprojeto", userId: beatriz.id, weekStart: monday, plannedHours: 12 },
      { stageId: "demo-lumina-anteprojeto", userId: rafael.id, weekStart: monday, plannedHours: 10 },
      { stageId: "demo-jardins-obra", userId: lucas.id, weekStart: monday, plannedHours: 10 },
      { stageId: "demo-orbita-conceito", userId: marina.id, weekStart: monday, plannedHours: 14 },
      { stageId: "demo-orbita-conceito", userId: rafael.id, weekStart: monday, plannedHours: 14 },
    ] });

    await tx.formalApproval.createMany({ data: [
      { projectId: residence.id, stageId: "demo-aurora-executivo", title: "Aprovação do Projeto Executivo — Revisão 03", status: "PENDING", requestedById: marina.id, createdAt: days(-2) },
      { projectId: clinic.id, stageId: "demo-lumina-conceito", title: "Aceite do conceito de interiores", status: "APPROVED", requestedById: beatriz.id, decidedById: marina.id, signerName: "Dra. Helena Martins", feedback: "Conceito aprovado para desenvolvimento.", decidedAt: days(-18), createdAt: days(-21) },
    ] });

    await tx.changeRequest.createMany({ data: [
      { projectId: residence.id, requestedById: marina.id, title: "Adega climatizada junto à área gourmet", description: "Inclusão de adega para 120 garrafas, com revisão de marcenaria, elétrica e climatização.", impactHours: 18, impactAmount: 8_400, impactDays: 5, status: "PENDING", createdAt: days(-1) },
      { projectId: apartment.id, requestedById: lucas.id, title: "Troca do revestimento da varanda", description: "Substituição pelo quartzito Mont Blanc e adequação do detalhamento de paginação.", impactHours: 6, impactAmount: 4_850, impactDays: 2, status: "APPROVED", clientFeedback: "Aprovado, podem seguir com a nova pedra.", decidedAt: days(-7), createdAt: days(-9) },
    ] });

    await tx.projectInvoice.create({ data: { projectId: residence.id, description: "3ª parcela — Projeto Executivo", amountCents: 4_850_000, dueDate: days(-8), status: "PAID", paidAt: days(-9), paymentInstructions: "PIX: financeiro@ateliernorte.com.br", reminders: { create: [{ type: "DUE_SOON", email: "camila.vasconcelos@example.com", sentAt: days(-11) }] } } });
    await tx.projectInvoice.create({ data: { projectId: residence.id, description: "4ª parcela — Detalhamento de Interiores", amountCents: 3_250_000, dueDate: days(12), status: "PENDING", paymentInstructions: "PIX: financeiro@ateliernorte.com.br" } });
    await tx.projectInvoice.create({ data: { projectId: clinic.id, description: "2ª parcela — Anteprojeto", amountCents: 2_680_000, dueDate: days(-15), status: "PAID", paidAt: days(-15), paymentInstructions: "PIX: financeiro@ateliernorte.com.br" } });
    await tx.projectInvoice.create({ data: { projectId: apartment.id, description: "Parcela de acompanhamento de obra", amountCents: 1_950_000, dueDate: days(4), status: "PENDING", paymentInstructions: "PIX: financeiro@ateliernorte.com.br" } });
    await tx.projectInvoice.create({ data: { projectId: office.id, description: "Entrada — Workplace Strategy", amountCents: 6_200_000, dueDate: days(-24), status: "PAID", paidAt: days(-25), paymentInstructions: "Transferência bancária conforme contrato" } });

    const suppliers = await Promise.all([
      tx.supplier.create({ data: { id: "demo-fornecedor-madeira", studioId: studio.id, name: "Linha Nativa Marcenaria", category: "Marcenaria", contact: "Paulo Menezes", email: "comercial@linhanativa.example.com", phone: "(11) 97777-1204", rating: 4.8, notes: "Excelente acabamento e boa comunicação em obra." } }),
      tx.supplier.create({ data: { id: "demo-fornecedor-iluminacao", studioId: studio.id, name: "Lume Técnica", category: "Iluminação", contact: "Renata Prado", email: "renata@lumetecnica.example.com", phone: "(11) 96666-3308", rating: 4.6 } }),
      tx.supplier.create({ data: { id: "demo-fornecedor-pedras", studioId: studio.id, name: "Pedra Clara Marmoraria", category: "Mármores e pedras", contact: "Bruno Salles", email: "orcamentos@pedraclara.example.com", phone: "(11) 95555-7011", rating: 4.4 } }),
    ]);
    const [woodwork, lighting, stone] = suppliers;

    const quoteRequest = await tx.quoteRequest.create({ data: { id: "demo-cotacao-aurora-marcenaria", projectId: residence.id, studioId: studio.id, title: "Marcenaria — Cozinha e Área Gourmet", deadline: days(8), status: "OPEN", items: { create: [
      { name: "Armários inferiores em lâmina natural", qty: 12.5, unit: "m²" },
      { name: "Armários superiores laqueados", qty: 8, unit: "m²" },
      { name: "Ilha gourmet com painéis", qty: 1, unit: "vb" },
    ] } } });
    await tx.quote.create({ data: { projectId: residence.id, supplierId: woodwork.id, quoteRequestId: quoteRequest.id, status: "RECEBIDA", total: 68_900, subtotalCents: 6_540_000, freightCents: 150_000, installationCents: 300_000, discountCents: 0, totalCents: 6_990_000, validUntil: days(25), promisedDeliveryDate: days(62), supplierViewedAt: days(-2), notes: "Ferragens Blum e acabamento fosco inclusos.", items: { create: [
      { name: "Armários inferiores em lâmina natural", qty: 12.5, unit: "m²", unitPrice: 2_800, total: 35_000, unitPriceCents: 280_000, totalCents: 3_500_000 },
      { name: "Armários superiores laqueados", qty: 8, unit: "m²", unitPrice: 2_300, total: 18_400, unitPriceCents: 230_000, totalCents: 1_840_000 },
      { name: "Ilha gourmet com painéis", qty: 1, unit: "vb", unitPrice: 12_000, total: 12_000, pricingMode: "FIXED", unitPriceCents: 1_200_000, totalCents: 1_200_000 },
    ] } } });
    await tx.quote.create({ data: { projectId: residence.id, supplierId: stone.id, status: "APROVADA", total: 24_600, subtotalCents: 2_310_000, freightCents: 60_000, installationCents: 90_000, totalCents: 2_460_000, validUntil: days(18), promisedDeliveryDate: days(20), approvedById: marina.id, notes: "Bancadas em quartzito Taj Mahal.", items: { create: [{ name: "Bancadas e frontões", qty: 14, unit: "m²", unitPrice: 1_650, total: 23_100, unitPriceCents: 165_000, totalCents: 2_310_000 }] } } });
    await tx.quote.create({ data: { projectId: clinic.id, supplierId: lighting.id, status: "AGUARDANDO", total: 0, totalCents: 0, validUntil: days(14), notes: "Cotação de perfis, spots e luminárias decorativas." } });

    await tx.budgetProposal.create({ data: { projectId: office.id, studioId: studio.id, title: "Proposta de Arquitetura Corporativa — Sede Órbita", area: 980, totalHours: 416, hourlyRate: 220, areaRate: 148.98, subtotal: 124_600, discount: 3, indirectCostPct: 8, taxPct: 6, riskReservePct: 4, estimatedCost: 71_500, total: 146_000, validDays: 30, notes: "Inclui workplace strategy, conceito, anteprojeto, executivo e compatibilização.", aiGenerated: true, tier: "premium", status: "accepted", sentAt: days(-32), items: { create: [
      { category: "Briefing", description: "Workplace strategy e programa de necessidades", unit: "h", qty: 48, unitPrice: 220, total: 10_560 },
      { category: "Estudo Preliminar", description: "Conceito, layout e estudos de ocupação", unit: "h", qty: 88, unitPrice: 220, total: 19_360 },
      { category: "Anteprojeto", description: "Anteprojeto completo e apresentações", unit: "h", qty: 120, unitPrice: 220, total: 26_400 },
      { category: "Projeto Executivo", description: "Executivo, detalhamentos e compatibilização", unit: "h", qty: 160, unitPrice: 220, total: 35_200 },
    ] } } });

    const teamChannel = await tx.channel.create({ data: { studioId: studio.id, name: "geral-equipe", type: "TEAM", members: { create: users.map((user) => ({ userId: user.id, lastRead: days(-1) })) } } });
    const residenceChannel = await tx.channel.create({ data: { studioId: studio.id, projectId: residence.id, name: "residencia-aurora", type: "PROJECT", members: { create: [marina, lucas, beatriz, rafael].map((user) => ({ userId: user.id, lastRead: days(-2) })) } } });
    await tx.message.createMany({ data: [
      { channelId: teamChannel.id, userId: marina.id, content: "Bom dia, equipe! Prioridade de hoje: fechamento do executivo da Aurora e perspectivas da Clínica Lumina.", createdAt: days(-1, 8) },
      { channelId: teamChannel.id, userId: lucas.id, content: "Compatibilização da Aurora revisada. Vou subir a R03 até o fim da manhã.", createdAt: days(-1, 9) },
      { channelId: residenceChannel.id, userId: beatriz.id, content: "Moodboard da área social aprovado pelo cliente ✨", createdAt: days(-3, 15) },
      { channelId: residenceChannel.id, userId: lucas.id, content: "Projeto executivo enviado para aprovação.", type: "STATUS_UPDATE", createdAt: days(-2, 17) },
      { channelId: residenceChannel.id, userId: marina.id, content: "Ótimo. Assim que aprovarem, liberamos o pacote para orçamento final.", createdAt: days(-2, 17) },
    ] });

    await tx.projectActivity.createMany({ data: [
      { projectId: residence.id, actorId: lucas.id, type: "FILE_UPLOADED", message: "Lucas enviou Aurora_Planta_Executiva_R03.pdf para revisão.", createdAt: days(-2, 17) },
      { projectId: residence.id, actorId: marina.id, type: "APPROVAL_REQUESTED", message: "Projeto Executivo enviado para aprovação do cliente.", createdAt: days(-2, 17) },
      { projectId: residence.id, actorId: beatriz.id, type: "FILE_APPROVED", message: "Moodboard da Área Social foi aprovado pelo cliente.", createdAt: days(-4, 14) },
      { projectId: clinic.id, actorId: beatriz.id, type: "STAGE_UPDATED", message: "Anteprojeto avançou para 62% de conclusão.", createdAt: days(-1, 16) },
      { projectId: apartment.id, actorId: lucas.id, type: "SITE_VISIT", message: "Visita técnica de marcenaria registrada.", createdAt: days(-2, 11) },
    ] });

    await tx.notification.createMany({ data: [
      { userId: marina.id, projectId: residence.id, type: "APPROVAL_PENDING", title: "Aprovação aguardando cliente", body: "Projeto Executivo R03 da Residência Aurora está em revisão.", createdAt: days(-2, 17) },
      { userId: marina.id, projectId: residence.id, type: "CHANGE_REQUEST", title: "Alteração de escopo enviada", body: "Adega climatizada aguarda decisão do cliente.", createdAt: days(-1, 13) },
      { userId: beatriz.id, projectId: clinic.id, type: "TASK_DUE", title: "Entrega nesta semana", body: "Perspectivas da recepção da Clínica Lumina.", createdAt: days(-1, 9) },
    ] });
  }, { maxWait: 30_000, timeout: 60_000 });

  const demoStudio = await prisma.studio.findUnique({
    where: { slug: DEMO_SLUG },
    include: {
      subscription: true,
      _count: { select: { projects: true, members: true, suppliers: true, channels: true, proposals: true } },
    },
  });
  const demoUser = await prisma.user.findUnique({ where: { email: "marina@demo.canone.com" } });
  if (!demoStudio || !demoUser?.password || !(await bcrypt.compare(DEMO_PASSWORD, demoUser.password))) {
    throw new Error("A validação final da conta demonstrativa falhou.");
  }
  const projectIds = (await prisma.project.findMany({
    where: { studioId: demoStudio.id },
    select: { id: true },
  })).map((project) => project.id);
  const [hours, invoices, quotes, tasks, files] = await Promise.all([
    prisma.timeEntry.count({ where: { projectId: { in: projectIds } } }),
    prisma.projectInvoice.count({ where: { projectId: { in: projectIds } } }),
    prisma.quote.count({ where: { projectId: { in: projectIds } } }),
    prisma.stageTask.count({ where: { projectId: { in: projectIds } } }),
    prisma.stageFile.count({ where: { stage: { projectId: { in: projectIds } } } }),
  ]);

  console.log("\n✅ Conta demonstrativa criada e validada com sucesso");
  console.log("   Estúdio: Atelier Norte Arquitetura");
  console.log("   Plano: Enterprise");
  console.log("   Login: marina@demo.canone.com");
  console.log(`   Senha: ${DEMO_PASSWORD}`);
  console.log(`   Conteúdo: ${demoStudio._count.projects} projetos, ${demoStudio._count.members} membros, ${hours} lançamentos de horas, ${tasks} tarefas, ${files} arquivos, ${invoices} cobranças, ${quotes} cotações`);
  console.log(`   Catálogo: ${demoStudio._count.suppliers} fornecedores, ${demoStudio._count.channels} canais e ${demoStudio._count.proposals} proposta aceita`);
  console.log(`   Assinatura: ${demoStudio.plan} / ${demoStudio.subscription?.status}\n`);
}

main()
  .catch((error) => {
    console.error("❌ Não foi possível criar a conta demonstrativa:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
