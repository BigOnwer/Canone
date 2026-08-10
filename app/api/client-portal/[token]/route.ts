import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { buildStageDecisionEmail, sendEmail } from "@/app/lib/email";
import { notifyProjectStudio } from "@/app/lib/notifications";
import { requirePlanFeature } from "@/app/lib/billing";
import { z } from "zod";

type Params = { params: Promise<{ token: string }> };

async function resolveToken(token: string) {
  return prisma.clientToken.findUnique({
    where: { token },
    select: { active: true, expiresAt: true, projectId: true, project: { select: { studioId: true } } },
  });
}

async function notifyStudioAboutStageDecision(input: {
  projectId: string;
  clientName: string;
  stageName: string;
  approved: boolean;
  feedback?: string;
}) {
  try {
    const project = await prisma.project.findUnique({
      where: { id: input.projectId },
      select: { name: true, studio: { select: { name: true, members: { select: { user: { select: { name: true, email: true } } } } } } },
    });
    if (!project) return;
    const recipients = [...new Map(project.studio.members.map((member) => [member.user.email, member.user.name])).entries()];
    await Promise.all(recipients.map(async ([email, name]) => {
      const message = buildStageDecisionEmail({
        recipientName: name, clientName: input.clientName, studioName: project.studio.name,
        projectName: project.name, stageName: input.stageName, approved: input.approved, feedback: input.feedback,
      });
      await sendEmail({ to: email, ...message });
    }));
  } catch (error) {
    console.error("[portal] Falha ao notificar decisão da etapa:", error);
  }
}

// GET — full project data for client portal
export async function GET(_req: NextRequest, { params }: Params) {
  const { token } = await params;
  const ct = await resolveToken(token);
  if (!ct?.active || (ct.expiresAt && ct.expiresAt < new Date())) return NextResponse.json({ error: "Link inválido ou expirado" }, { status: 404 });

  const planAccess = await requirePlanFeature(ct.project.studioId, "clientPortal");
  if (planAccess) return planAccess;

  const project = await prisma.project.findUnique({
    where: { id: ct.projectId },
    include: {
      studio: { select: { name: true, logoUrl: true } },
      briefing: true,
      changeRequests: {
        include: { requestedBy: { select: { name: true } } },
        orderBy: { createdAt: "desc" },
      },
      stages: {
        orderBy: { order: "asc" },
        include: {
          deliverables: true,
          files: {
            where: { visibleToClient: true },
            select: { id: true, name: true, url: true, mimeType: true, description: true, version: true, approvalStatus: true, clientFeedback: true, reviewedAt: true, createdAt: true },
            orderBy: { createdAt: "desc" },
          },
          comments: {
            include: { user: { select: { id: true, name: true, role: true } } },
            orderBy: { createdAt: "asc" },
            take: 50,
          },
        },
      },
    },
  });

  if (!project) return NextResponse.json({ error: "Projeto não encontrado" }, { status: 404 });

  return NextResponse.json({
    project: {
      id: project.id,
      name: project.name,
      clientName: project.clientName,
      type: project.type,
      status: project.status,
      progress: project.progress,
      area: project.area,
      address: project.address,
      startDate: project.startDate,
      endDate: project.endDate,
      description: project.description,
      stages: project.stages,
      hasBriefing: !!project.briefing,
      briefingData: project.briefing?.data ?? null,
      changeRequests: project.changeRequests,
    },
    studio: project.studio,
  });
}

// POST — client posts a comment on a stage
const commentSchema = z.object({
  content: z.string().min(1).max(2000),
  stageId: z.string().optional(),
  clientName: z.string().min(1).max(100),
});

export async function POST(req: NextRequest, { params }: Params) {
  const { token } = await params;
  const ct = await resolveToken(token);
  if (!ct?.active || (ct.expiresAt && ct.expiresAt < new Date())) return NextResponse.json({ error: "Link inválido" }, { status: 404 });

  const planAccess = await requirePlanFeature(ct.project.studioId, "clientPortal");
  if (planAccess) return planAccess;

  const body = await req.json();
  const parsed = commentSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });

  const clientUser = await prisma.user.upsert({
    where: { email: `client-${ct.projectId}@portal.arqflow` },
    create: { name: parsed.data.clientName, email: `client-${ct.projectId}@portal.arqflow`, role: "CLIENTE" },
    update: { name: parsed.data.clientName },
  });

  const comment = await prisma.comment.create({
    data: {
      projectId: ct.projectId,
      stageId: parsed.data.stageId ?? null,
      userId: clientUser.id,
      content: parsed.data.content,
    },
    include: { user: { select: { id: true, name: true, role: true } } },
  });

  await notifyProjectStudio({
    projectId: ct.projectId,
    type: "CLIENT_COMMENT",
    title: "Novo comentário do cliente",
    body: `${parsed.data.clientName} enviou uma mensagem no projeto.`,
    data: { stageId: parsed.data.stageId },
  });

  return NextResponse.json(comment, { status: 201 });
}

// PATCH — client approves or rejects a stage
const approvalSchema = z.object({
  stageId: z.string(),
  action: z.enum(["approve", "reject"]),
  feedback: z.string().optional(),
  clientName: z.string().min(1),
});

const changeDecisionSchema = z.object({
  changeRequestId: z.string(),
  action: z.enum(["approve", "reject"]),
  feedback: z.string().trim().max(2000).optional(),
});

const fileDecisionSchema = z.object({
  fileId: z.string(),
  action: z.enum(["approve", "requestChanges"]),
  feedback: z.string().trim().max(2000).optional(),
});

export async function PATCH(req: NextRequest, { params }: Params) {
  const { token } = await params;
  const ct = await resolveToken(token);
  if (!ct?.active || (ct.expiresAt && ct.expiresAt < new Date())) return NextResponse.json({ error: "Link inválido" }, { status: 404 });

  const planAccess = await requirePlanFeature(ct.project.studioId, "clientPortal");
  if (planAccess) return planAccess;

  const body = await req.json();
  if (body.fileId) {
    const parsedFile = fileDecisionSchema.safeParse(body);
    if (!parsedFile.success) return NextResponse.json({ error: parsedFile.error.issues[0].message }, { status: 400 });
    if (parsedFile.data.action === "requestChanges" && !parsedFile.data.feedback) {
      return NextResponse.json({ error: "Explique as alterações desejadas." }, { status: 400 });
    }
    const file = await prisma.stageFile.findFirst({ where: { id: parsedFile.data.fileId, visibleToClient: true, stage: { projectId: ct.projectId } } });
    if (!file) return NextResponse.json({ error: "Arquivo não encontrado" }, { status: 404 });
    const updated = await prisma.stageFile.update({
      where: { id: file.id },
      data: {
        approvalStatus: parsedFile.data.action === "approve" ? "APPROVED" : "CHANGES_REQUESTED",
        clientFeedback: parsedFile.data.feedback || null,
        reviewedAt: new Date(),
      },
    });
    await notifyProjectStudio({
      projectId: ct.projectId,
      type: parsedFile.data.action === "approve" ? "FILE_APPROVED" : "FILE_CHANGES_REQUESTED",
      title: parsedFile.data.action === "approve" ? "Arquivo aprovado pelo cliente" : "Cliente solicitou alterações",
      body: `${file.name}${parsedFile.data.feedback ? ` · ${parsedFile.data.feedback}` : ""}`,
      data: { fileId: file.id },
    });
    return NextResponse.json(updated);
  }
  if (body.changeRequestId) {
    const parsedChange = changeDecisionSchema.safeParse(body);
    if (!parsedChange.success) return NextResponse.json({ error: parsedChange.error.issues[0].message }, { status: 400 });

    const change = await prisma.changeRequest.findFirst({
      where: { id: parsedChange.data.changeRequestId, projectId: ct.projectId },
    });
    if (!change) return NextResponse.json({ error: "AlteraÃ§Ã£o nÃ£o encontrada" }, { status: 404 });
    if (change.status !== "PENDING") return NextResponse.json({ error: "Esta alteraÃ§Ã£o jÃ¡ foi decidida." }, { status: 400 });

    const updated = await prisma.changeRequest.update({
      where: { id: change.id },
      data: {
        status: parsedChange.data.action === "approve" ? "APPROVED" : "REJECTED",
        clientFeedback: parsedChange.data.feedback || null,
        decidedAt: new Date(),
      },
    });
    await notifyProjectStudio({
      projectId: ct.projectId,
      type: parsedChange.data.action === "approve" ? "CHANGE_APPROVED" : "CHANGE_REJECTED",
      title: parsedChange.data.action === "approve" ? "Alteração de escopo aprovada" : "Alteração de escopo recusada",
      body: change.title,
      data: { changeRequestId: change.id },
    });
    return NextResponse.json(updated);
  }
  const parsed = approvalSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });

  const { stageId, action, feedback, clientName } = parsed.data;

  const stage = await prisma.stage.findFirst({ where: { id: stageId, projectId: ct.projectId } });
  if (!stage) return NextResponse.json({ error: "Etapa não encontrada" }, { status: 404 });
  if (stage.status !== "APROVACAO") return NextResponse.json({ error: "Etapa não aguarda aprovação" }, { status: 400 });

  const newStatus = action === "approve" ? "APROVADO" : "REPROVADO";

  await prisma.stage.update({
    where: { id: stageId },
    data: { status: newStatus, ...(action === "approve" ? { progress: 100 } : {}) },
  });

  // Post feedback as comment if provided
  if (feedback?.trim()) {
    const clientUser = await prisma.user.upsert({
      where: { email: `client-${ct.projectId}@portal.arqflow` },
      create: { name: clientName, email: `client-${ct.projectId}@portal.arqflow`, role: "CLIENTE" },
      update: { name: clientName },
    });
    await prisma.comment.create({
      data: {
        projectId: ct.projectId,
        stageId,
        userId: clientUser.id,
        content: feedback,
      },
    });
  }

  // Recalculate project progress
  const allStages = await prisma.stage.findMany({ where: { projectId: ct.projectId }, select: { status: true } });
  const approved = allStages.filter((stageItem) => stageItem.status === "APROVADO").length;
  await prisma.project.update({
    where: { id: ct.projectId },
    data: { progress: Math.round((approved / allStages.length) * 100) },
  });

  await notifyStudioAboutStageDecision({
    projectId: ct.projectId,
    clientName,
    stageName: stage.name,
    approved: action === "approve",
    feedback,
  });

  await notifyProjectStudio({
    projectId: ct.projectId,
    type: action === "approve" ? "STAGE_APPROVED" : "STAGE_REJECTED",
    title: action === "approve" ? "Etapa aprovada pelo cliente" : "Etapa reprovada pelo cliente",
    body: `${stage.name}${feedback ? ` · ${feedback}` : ""}`,
    data: { stageId },
  });

  return NextResponse.json({ status: newStatus });
}
