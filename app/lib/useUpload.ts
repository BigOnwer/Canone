"use client";
import { useState } from "react";

export interface UploadedFile {
  name: string;
  url: string;
  size: number;
  mimeType: string;
  path: string;
}

export function useUpload(folder?: string) {
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");

  const upload = async (file: File): Promise<UploadedFile | null> => {
    setUploading(true);
    setProgress(0);
    setError("");

    try {
      // 1. Get signed URL from our API
      const signRes = await fetch("/api/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fileName: file.name, mimeType: file.type, folder }),
      });

      const signData = await signRes.json();
      if (!signRes.ok) throw new Error(signData.error ?? "Erro ao obter URL de upload");

      const { signedUrl, publicUrl, path } = signData;

      // 2. Upload directly to Supabase with XHR for progress
      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("PUT", signedUrl);
        // No Content-Type header here on purpose — it must match exactly what
        // was signed server-side. Since the server omits it from the signature,
        // we omit it here too, avoiding SignatureDoesNotMatch errors.
        xhr.upload.onprogress = (e) => {
          if (e.lengthComputable) setProgress(Math.round((e.loaded / e.total) * 100));
        };
        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 400) resolve();
          else reject(new Error(`Upload falhou: ${xhr.status} ${xhr.responseText}`));
        };
        xhr.onerror = () => reject(new Error("Erro de rede ao enviar arquivo"));
        // Strip the Blob's inherent MIME type by rewrapping it with an empty
        // type. Browsers auto-attach a Content-Type from file.type on send()
        // even without setRequestHeader, which breaks SigV4 if the server
        // signed the request without that header. An untyped Blob sends
        // with no Content-Type at all, matching the unsigned URL.
        const untyped = new Blob([file], { type: "" });
        xhr.send(untyped);
      });

      setProgress(100);
      return {
        name: file.name,
        url: publicUrl,
        size: file.size,
        mimeType: file.type,
        path,
      };
    } catch (e: any) {
      setError(e.message);
      return null;
    } finally {
      setUploading(false);
    }
  };

  return { upload, uploading, progress, error, setError };
}
