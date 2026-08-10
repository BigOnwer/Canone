import { NextRequest, NextResponse } from "next/server";
import { requireAuth, isAuthError } from "@/app/lib/auth-helpers";
import { s3, STORAGE_BUCKET, getPublicUrl } from "@/app/lib/s3";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

export async function POST(req: NextRequest) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;

  const { fileName, folder } = await req.json();
  if (!fileName) {
    return NextResponse.json({ error: "fileName obrigatório" }, { status: 400 });
  }

  if (!process.env.SUPABASE_S3_ACCESS_KEY || !process.env.SUPABASE_S3_SECRET_KEY) {
    return NextResponse.json(
      { error: "Credenciais S3 do Supabase não configuradas no .env (SUPABASE_S3_ACCESS_KEY / SUPABASE_S3_SECRET_KEY)" },
      { status: 500 }
    );
  }

  const safe = fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
  const path = `${folder ?? ctx.studioId}/${Date.now()}_${safe}`;

  try {
    // IMPORTANT: do NOT include ContentType here.
    // SigV4 signs whatever headers are passed to the command, and if the
    // browser's actual Content-Type header doesn't match byte-for-byte
    // (common with files like .txt with ambiguous MIME types), S3 rejects
    // the upload with SignatureDoesNotMatch. Omitting it keeps the signed
    // URL header-agnostic so the browser can PUT with or without the header.
    const command = new PutObjectCommand({
      Bucket: STORAGE_BUCKET,
      Key: path,
    });

    const signedUrl = await getSignedUrl(s3, command, { expiresIn: 600 });

    return NextResponse.json({
      signedUrl,
      publicUrl: getPublicUrl(path),
      path,
      bucket: STORAGE_BUCKET,
    });
  } catch (err: any) {
    console.error("[UPLOAD] S3 sign error:", err);
    return NextResponse.json(
      { error: err.message ?? "Erro ao gerar URL de upload" },
      { status: 500 }
    );
  }
}
