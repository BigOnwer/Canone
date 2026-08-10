import { NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { requireAuth, isAuthError, requireAdmin } from "@/app/lib/auth-helpers";
import { STORAGE_BUCKET, getPublicUrl } from "@/app/lib/s3";

/**
 * One-time maintenance endpoint: rewrites StageFile.url for any record
 * that points to a bucket name different from the current
 * SUPABASE_STORAGE_BUCKET (e.g. files uploaded before the bucket name
 * was corrected from "arqflow-files" to "arquivos").
 *
 * Safe to call multiple times — only rewrites mismatched URLs, leaves
 * everything else untouched. Admin-only.
 */
export async function POST() {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;

  const adminCheck = requireAdmin(ctx);
  if (adminCheck) return adminCheck;

  const files = await prisma.stageFile.findMany({
    where: { stage: { project: { studioId: ctx.studioId } } },
    select: { id: true, url: true },
  });

  const publicUrlPattern = /\/storage\/v1\/object\/public\/([^/]+)\/(.+)$/;
  let fixed = 0;
  const details: { id: string; oldUrl: string; newUrl: string }[] = [];

  for (const file of files) {
    const match = file.url.match(publicUrlPattern);
    if (!match) continue; // not a recognizable Supabase public URL, skip

    const [, bucketInUrl, objectPath] = match;
    if (bucketInUrl === STORAGE_BUCKET) continue; // already correct

    const newUrl = getPublicUrl(objectPath);
    await prisma.stageFile.update({ where: { id: file.id }, data: { url: newUrl } });
    details.push({ id: file.id, oldUrl: file.url, newUrl });
    fixed++;
  }

  return NextResponse.json({
    message: `${fixed} arquivo(s) corrigido(s) para o bucket "${STORAGE_BUCKET}"`,
    fixed,
    details,
  });
}
