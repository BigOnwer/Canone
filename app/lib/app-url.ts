export function getAppBaseUrl(): string {
  const configuredUrl =
    process.env.NEXTAUTH_URL ??
    process.env.AUTH_URL ??
    process.env.NEXT_PUBLIC_APP_URL;

  if (!configuredUrl) {
    if (process.env.NODE_ENV === "production") {
      throw new Error(
        "Configure NEXTAUTH_URL (ou AUTH_URL/NEXT_PUBLIC_APP_URL) com a URL publica do Canonê.",
      );
    }
    return "http://localhost:3000";
  }

  try {
    return new URL(configuredUrl).origin;
  } catch {
    throw new Error("A URL publica configurada para o Canonê e invalida.");
  }
}
