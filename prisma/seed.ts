import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../app/generated/prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

async function main() {
  console.log("🌱 Seeding database...");

  // Create demo admin user
  const hashedPassword = await bcrypt.hash("123456", 12);

  const user = await prisma.user.upsert({
    where: { email: "admin@arqflow.com" },
    update: {},
    create: {
      name: "Ana Souza",
      email: "admin@arqflow.com",
      password: hashedPassword,
      role: "ADMIN",
    },
  });

  console.log(`✅ Usuário demo criado: ${user.email}`);

  // Create a demo studio
  const studio = await prisma.studio.upsert({
    where: { slug: "studio-arqflow-demo" },
    update: {},
    create: {
      name: "Studio Canonê Demo",
      slug: "studio-arqflow-demo",
      members: {
        create: {
          userId: user.id,
          role: "ADMIN",
        },
      },
    },
  });

  console.log(`✅ Estúdio demo criado: ${studio.name}`);

  // Create sample projects
  const projects = [
    {
      name: "Residência Monteiro",
      client: "Família Monteiro",
      status: "ANTEPROJETO" as const,
      progress: 45,
      budget: 180000,
      area: 420,
      address: "Belo Horizonte, MG",
    },
    {
      name: "Escritório Nexus Tech",
      client: "Nexus Tecnologia",
      status: "EXECUTIVO" as const,
      progress: 78,
      budget: 340000,
      area: 1200,
      address: "São Paulo, SP",
    },
  ];

  for (const p of projects) {
    await prisma.project.upsert({
      where: { id: `demo-${p.name.replace(/\s/g, "-").toLowerCase()}` },
      update: {},
      create: {
        id: `demo-${p.name.replace(/\s/g, "-").toLowerCase()}`,
        studioId: studio.id,
        name: p.name,
        clientName: p.client,
        status: p.status,
        progress: p.progress,
        budget: p.budget,
        area: p.area,
        address: p.address,
        tags: [],
      },
    });
  }

  console.log(`✅ ${projects.length} projetos demo criados`);
  console.log("\n🎉 Seed concluído!");
  console.log("   Login: admin@arqflow.com");
  console.log("   Senha: 123456");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
