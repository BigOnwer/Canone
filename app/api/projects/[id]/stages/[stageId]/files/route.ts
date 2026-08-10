import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { requireAuth, isAuthError, requireProjectAccess } from "@/app/lib/auth-helpers";
import { z } from "zod";

// Accept any non-empty string for url instead of z.string().url() — Supabase
// public URLs are always well-formed on our side, but validating strictly
// here only adds a failure point if extra encoding/edge cases slip through.
const fileSchema = z.object({
  name: z.string().min(1),
  url: z.string().min(1),
  size: z.number().nullish(),
  mimeType: z.string().nullish(),
  description: z.string().nullish(),
  visibleToClient: z.boolean().default(true),
  deliverableId: z.string().nullish(),
  replacesFileId: z.string().nullish(),
});

type Params = { params: Promise<{ id: string; stageId: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;
  const { id, stageId } = await params;

  const access = await requireProjectAccess(id, ctx.studioId);
  if (access instanceof NextResponse) return access;
  const stage = await prisma.stage.findFirst({ where: { id: stageId, projectId: id }, select: { id: true } });
  if (!stage) return NextResponse.json({ error: "Etapa não encontrada neste projeto." }, { status: 404 });

  const files = await prisma.stageFile.findMany({
    where: { stageId },
    include: { uploadedBy: { select: { id: true, name: true } } },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(files);
}

export async function POST(req: NextRequest, { params }: Params) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;
  const { id, stageId } = await params;

  const access = await requireProjectAccess(id, ctx.studioId);
  if (access instanceof NextResponse) return access;
  const stage = await prisma.stage.findFirst({ where: { id: stageId, projectId: id }, select: { id: true } });
  if (!stage) return NextResponse.json({ error: "Etapa não encontrada neste projeto." }, { status: 404 });

  const body = await req.json();
  const parsed = fileSchema.safeParse(body);
  if (!parsed.success) {
    console.error("[STAGE_FILES] Validation failed:", parsed.error.issues, "body:", body);
    return NextResponse.json(
      { error: parsed.error.issues[0].message, issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const previousFile = parsed.data.replacesFileId
    ? await prisma.stageFile.findFirst({ where: { id: parsed.data.replacesFileId, stageId } })
    : null;
  if (parsed.data.replacesFileId && !previousFile) {
    return NextResponse.json({ error: "Arquivo a ser versionado não encontrado nesta etapa." }, { status: 404 });
  }
  const deliverable = parsed.data.deliverableId
    ? await prisma.deliverable.findFirst({ where: { id: parsed.data.deliverableId, stageId }, select: { id: true } })
    : null;
  if (parsed.data.deliverableId && !deliverable) {
    return NextResponse.json({ error: "Entregável não encontrado nesta etapa." }, { status: 404 });
  }

  const file = await prisma.$transaction(async (tx) => {
    if (previousFile) await tx.stageFile.update({ where: { id: previousFile.id }, data: { visibleToClient: false } });
    return tx.stageFile.create({
      data: {
        stageId,
        uploadedById: ctx.userId,
        name: parsed.data.name,
        url: parsed.data.url,
        size: parsed.data.size,
        mimeType: parsed.data.mimeType,
        description: parsed.data.description,
        visibleToClient: parsed.data.visibleToClient,
        deliverableId: deliverable?.id ?? null,
        replacesFileId: previousFile?.id ?? null,
        version: previousFile ? previousFile.version + 1 : 1,
      },
      include: { uploadedBy: { select: { id: true, name: true } } },
    });
  });

  if (deliverable) {
    await prisma.deliverable.update({
      where: { id: deliverable.id },
      data: { done: true, fileUrl: parsed.data.url },
    });
  }

  return NextResponse.json(file, { status: 201 });
}

export async function PATCH(req: NextRequest, { params }: Params) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;
  const { id, stageId } = await params;

  const access = await requireProjectAccess(id, ctx.studioId);
  if (access instanceof NextResponse) return access;
  const stage = await prisma.stage.findFirst({ where: { id: stageId, projectId: id }, select: { id: true } });
  if (!stage) return NextResponse.json({ error: "Etapa não encontrada neste projeto." }, { status: 404 });

  const { fileId, visibleToClient } = await req.json();
  if (!fileId) return NextResponse.json({ error: "fileId obrigatório" }, { status: 400 });
  if (typeof visibleToClient !== "boolean") return NextResponse.json({ error: "visibleToClient deve ser booleano" }, { status: 400 });

  const file = await prisma.stageFile.findFirst({ where: { id: fileId, stageId } });
  if (!file) return NextResponse.json({ error: "Arquivo não encontrado nesta etapa" }, { status: 404 });
  const updated = await prisma.stageFile.update({
    where: { id: file.id },
    data: { visibleToClient },
  });

  return NextResponse.json(updated);
}

export async function DELETE(req: NextRequest, { params }: Params) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;
  const { id, stageId } = await params;

  const access = await requireProjectAccess(id, ctx.studioId);
  if (access instanceof NextResponse) return access;
  const stage = await prisma.stage.findFirst({ where: { id: stageId, projectId: id }, select: { id: true } });
  if (!stage) return NextResponse.json({ error: "Etapa não encontrada neste projeto." }, { status: 404 });

  const { fileId } = await req.json();
  if (!fileId) return NextResponse.json({ error: "fileId obrigatório" }, { status: 400 });

  await prisma.stageFile.deleteMany({ where: { id: fileId, stageId } });
  return NextResponse.json({ message: "Arquivo removido" });
}
