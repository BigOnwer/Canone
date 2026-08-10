import { S3Client } from "@aws-sdk/client-s3";

const endpoint = process.env.NEXT_PUBLIC_SUPABASE_STORAGE_URL;
const accessKeyId = process.env.SUPABASE_S3_ACCESS_KEY;
const secretAccessKey = process.env.SUPABASE_S3_SECRET_KEY;
const region = process.env.SUPABASE_S3_REGION ?? "us-east-1";

if (!endpoint || !accessKeyId || !secretAccessKey) {
  console.warn(
    "[s3] Missing Supabase S3 credentials. Set NEXT_PUBLIC_SUPABASE_STORAGE_URL, " +
    "SUPABASE_S3_ACCESS_KEY and SUPABASE_S3_SECRET_KEY in .env"
  );
}

export const s3 = new S3Client({
  endpoint,
  region,
  credentials: {
    accessKeyId: accessKeyId ?? "",
    secretAccessKey: secretAccessKey ?? "",
  },
  forcePathStyle: true, // required for Supabase / most S3-compatible providers
});

export const STORAGE_BUCKET = process.env.SUPABASE_STORAGE_BUCKET ?? "arqflow-files";

/** Public URL for an object, assuming the bucket is public */
export function getPublicUrl(path: string) {
  // Supabase public URLs use the REST API host, not the S3 endpoint
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  return `${base}/storage/v1/object/public/${STORAGE_BUCKET}/${path}`;
}
