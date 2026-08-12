import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { requireAuth, isAuthError } from "@/app/lib/auth-helpers";
import { checkPlanLimit, getProjectAccessPolicy, isProjectLockedByBilling } from "@/app/lib/billing";
import { z } from "zod";

const createSchema = z.object({
  name: z.string().min(2),
  clientName: z.string().min(2),
  clientEmail: z.string().email().optional().or(z.literal("")),
  clientPhone: z.string().optional(),
  type: z.enum(["residencial", "comercial", "corporativo"]).default("residencial"),
  budget: z.number().min(0).default(0),
  area: z.number().optional(),
  address: z.string().optional(),
  description: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  tags: z.array(z.string()).default([]),
  createDefaultStages: z.boolean().default(true),
});

const projectStatusSchema = z.enum([
  "BRIEFING", "CONCEITO", "ANTEPROJETO", "EXECUTIVO", "OBRA", "ENTREGUE", "PAUSADO", "CANCELADO",
]);

const DEFAULT_STAGES = [
  "Briefing & Levantamento",
  "Estudo Preliminar",
  "Anteprojeto",
  "Projeto Executivo",
  "Acompanhamento de Obra",
];

export async function GET(req: NextRequest) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;

  const { searchParams } = new URL(req.url);
  const status = projectStatusSchema.safeParse(searchParams.get("status")).data;
  const type = searchParams.get("type");
  const search = searchParams.get("q");

  const [projects, billingPolicy] = await Promise.all([
    prisma.project.findMany({
      where: {
        studioId: ctx.studioId,
        ...(status && { status }),
        ...(type && { type }),
        ...(search && {
          OR: [
            { name: { contains: search, mode: "insensitive" } },
            { clientName: { contains: search, mode: "insensitive" } },
          ],
        }),
      },
      include: {
        stages: {
          orderBy: { order: "asc" },
          select: { id: true, name: true, status: true, progress: true, order: true },
        },
        _count: { select: { timeEntries: true, quotes: true, comments: true } },
      },
      orderBy: { updatedAt: "desc" },
    }),
    getProjectAccessPolicy(ctx.studioId),
  ]);

  return NextResponse.json(
    projects.map((project) => ({
      ...project,
      billingLocked: isProjectLockedByBilling(project, billingPolicy),
    })),
  );
}

export async function POST(req: NextRequest) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;

  // Check plan limit
  const limit = await checkPlanLimit(ctx.studioId, "projects");
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: `Limite do plano atingido. O plano ${limit.plan} permite ${limit.limit} projeto(s) ativo(s). Faça upgrade para continuar.`,
        code: "PLAN_LIMIT_EXCEEDED",
        upgrade: true,
      },
      { status: 403 }
    );
  }

  const body = await req.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }

  const { createDefaultStages, startDate, endDate, ...data } = parsed.data;

  let project;
  try {
    project = await prisma.$transaction(async (transaction) => {
      await transaction.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${ctx.studioId}))`;

      if (limit.limit !== -1) {
        const activeProjects = await transaction.project.count({
          where: { studioId: ctx.studioId, status: { notIn: ["ENTREGUE", "CANCELADO"] } },
        });
        if (activeProjects >= limit.limit) throw new Error("PLAN_LIMIT_EXCEEDED");
      }

      return transaction.project.create({
        data: {
          studioId: ctx.studioId,
          ...data,
          clientEmail: data.clientEmail || null,
          startDate: startDate ? new Date(startDate) : null,
          endDate: endDate ? new Date(endDate) : null,
          stages: createDefaultStages
            ? {
                create: DEFAULT_STAGES.map((name, i) => ({
                  name,
                  order: i,
                  status: i === 0 ? "EM_ANDAMENTO" : "PENDENTE",
                })),
              }
            : undefined,
        },
        include: { stages: { orderBy: { order: "asc" } } },
      });
    });
  } catch (error) {
    if (error instanceof Error && error.message === "PLAN_LIMIT_EXCEEDED") {
      return NextResponse.json(
        {
          error: `Limite do plano atingido. O plano ${limit.plan} permite ${limit.limit} projeto(s) ativo(s). Faça upgrade para continuar.`,
          code: "PLAN_LIMIT_EXCEEDED",
          upgrade: true,
        },
        { status: 403 },
      );
    }
    throw error;
  }

  const billingPolicy = await getProjectAccessPolicy(ctx.studioId);
  return NextResponse.json(
    {
      ...project,
      billingLocked: isProjectLockedByBilling(project, billingPolicy),
    },
    { status: 201 },
  );
}
