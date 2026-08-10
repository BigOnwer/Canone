import { createHash, randomBytes } from "node:crypto";

export const EMAIL_CHANGE_TOKEN_TTL_MS = 30 * 60 * 1000;
export const PASSWORD_RESET_TOKEN_TTL_MS = 60 * 60 * 1000;

export function createSecureToken() {
  const rawToken = randomBytes(32).toString("base64url");
  return { rawToken, tokenHash: hashSecureToken(rawToken) };
}

export function hashSecureToken(rawToken: string) {
  return createHash("sha256").update(rawToken).digest("hex");
}

export function emailChangeIdentifier(userId: string, newEmail: string, oldEmail: string) {
  return `email-change:${userId}:${encodeURIComponent(newEmail)}:${encodeURIComponent(oldEmail)}`;
}

export function parseEmailChangeIdentifier(identifier: string) {
  const [purpose, userId, encodedNewEmail, encodedOldEmail, ...extra] = identifier.split(":");
  if (purpose !== "email-change" || !userId || !encodedNewEmail || !encodedOldEmail || extra.length) {
    return null;
  }
  try {
    return {
      userId,
      newEmail: decodeURIComponent(encodedNewEmail),
      oldEmail: decodeURIComponent(encodedOldEmail),
    };
  } catch {
    return null;
  }
}

export function passwordResetIdentifier(userId: string) {
  return `password-reset:${userId}`;
}

export function parsePasswordResetIdentifier(identifier: string) {
  const [purpose, userId, ...extra] = identifier.split(":");
  return purpose === "password-reset" && userId && extra.length === 0 ? { userId } : null;
}
