import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isAuthError, requireAdmin, requireAuth } from "@/app/lib/auth-helpers";
import { prisma } from "@/app/lib/prisma";
import { getPublicUrl, s3, STORAGE_BUCKET } from "@/app/lib/s3";

const imageKind = z.enum(["profile", "studioLogo"]);
const allowedContentType = z.enum(["image/jpeg", "image/png", "image/webp"]);
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const signSchema = z.object({
  kind: imageKind,
  contentType: allowedContentType,
  size: z.number().int().positive().max(MAX_IMAGE_SIZE),
});
const confirmSchema = z.object({ kind: imageKind, path: z.string().min(1) });

function storageIsConfigured() {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_STORAGE_URL &&
      process.env.SUPABASE_S3_ACCESS_KEY &&
      process.env.SUPABASE_S3_SECRET_KEY,
  );
}

function imagePath(kind: z.infer<typeof imageKind>, studioId: string, userId: string) {
  return kind === "profile"
    ? `settings/${studioId}/profiles/${userId}/avatar`
    : `settings/${studioId}/studio/logo`;
}

function matchesImageSignature(bytes: Uint8Array, contentType: z.infer<typeof allowedContentType>) {
  if (contentType === "image/jpeg") {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (contentType === "image/png") {
    return [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every(
      (value, index) => bytes[index] === value,
    );
  }
  return (
    String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
    String.fromCharCode(...bytes.slice(8, 12)) === "WEBP"
  );
}

async function authorizeKind(kind: z.infer<typeof imageKind>, ctx: Awaited<ReturnType<typeof requireAuth>>) {
  if (isAuthError(ctx) || kind === "profile") return null;
  return requireAdmin(ctx);
}

export async function POST(request: NextRequest) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;

  const parsed = signSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Envie uma imagem JPG, PNG ou WebP com no máximo 5 MB." },
      { status: 400 },
    );
  }
  const permissionError = await authorizeKind(parsed.data.kind, ctx);
  if (permissionError) return permissionError;
  if (!storageIsConfigured()) {
    return NextResponse.json({ error: "O armazenamento de imagens não está configurado." }, { status: 503 });
  }

  const path = imagePath(parsed.data.kind, ctx.studioId, ctx.userId);
  try {
    const command = new PutObjectCommand({
      Bucket: STORAGE_BUCKET,
      Key: path,
      ContentType: parsed.data.contentType,
      ContentLength: parsed.data.size,
      CacheControl: "public, max-age=31536000, immutable",
    });
    const signedUrl = await getSignedUrl(s3, command, { expiresIn: 300 });
    return NextResponse.json({
      signedUrl,
      path,
      contentType: parsed.data.contentType,
      expiresIn: 300,
    });
  } catch (error: unknown) {
    console.error("[settings.image] signing failed", {
      studioId: ctx.studioId,
      kind: parsed.data.kind,
      error: error instanceof Error ? error.message : String(error),
    });
    return NextResponse.json({ error: "Não foi possível preparar o envio da imagem." }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;

  const parsed = confirmSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Imagem inválida." }, { status: 400 });
  }
  const permissionError = await authorizeKind(parsed.data.kind, ctx);
  if (permissionError) return permissionError;

  const expectedPath = imagePath(parsed.data.kind, ctx.studioId, ctx.userId);
  if (parsed.data.path !== expectedPath) {
    return NextResponse.json({ error: "O arquivo não pertence a esta conta." }, { status: 403 });
  }

  try {
    const object = await s3.send(new HeadObjectCommand({ Bucket: STORAGE_BUCKET, Key: expectedPath }));
    const contentType = allowedContentType.safeParse(object.ContentType);
    if (
      !contentType.success ||
      !object.ContentLength ||
      object.ContentLength > MAX_IMAGE_SIZE
    ) {
      await s3.send(new DeleteObjectCommand({ Bucket: STORAGE_BUCKET, Key: expectedPath }));
      return NextResponse.json({ error: "O arquivo enviado não é uma imagem válida." }, { status: 400 });
    }

    const storedImage = await s3.send(
      new GetObjectCommand({ Bucket: STORAGE_BUCKET, Key: expectedPath, Range: "bytes=0-11" }),
    );
    const signature = await storedImage.Body?.transformToByteArray();
    if (!signature || !matchesImageSignature(signature, contentType.data)) {
      await s3.send(new DeleteObjectCommand({ Bucket: STORAGE_BUCKET, Key: expectedPath }));
      return NextResponse.json(
        { error: "O conteúdo do arquivo não corresponde a uma imagem JPG, PNG ou WebP." },
        { status: 400 },
      );
    }

    const imageUrl = `${getPublicUrl(expectedPath)}?v=${Date.now()}`;
    if (parsed.data.kind === "profile") {
      await prisma.user.update({ where: { id: ctx.userId }, data: { image: imageUrl } });
    } else {
      await prisma.studio.update({ where: { id: ctx.studioId }, data: { logoUrl: imageUrl } });
    }
    return NextResponse.json({ imageUrl });
  } catch (error: unknown) {
    console.error("[settings.image] confirmation failed", {
      studioId: ctx.studioId,
      kind: parsed.data.kind,
      error: error instanceof Error ? error.message : String(error),
    });
    return NextResponse.json({ error: "Não foi possível confirmar a imagem enviada." }, { status: 500 });
  }
}
