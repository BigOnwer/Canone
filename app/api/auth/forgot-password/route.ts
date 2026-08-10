import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  createSecureToken,
  PASSWORD_RESET_TOKEN_TTL_MS,
  passwordResetIdentifier,
} from "@/app/lib/auth-tokens";
import { getAppBaseUrl } from "@/app/lib/app-url";
import { buildPasswordResetEmail, sendEmail } from "@/app/lib/email";
import { prisma } from "@/app/lib/prisma";

const schema = z.object({ email: z.string().trim().email() });
const GENERIC_MESSAGE = "Se o email estiver cadastrado, você receberá um link para redefinir sua senha.";

export async function POST(request: NextRequest) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: GENERIC_MESSAGE });

  const email = parsed.data.email.toLowerCase();
  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, name: true, email: true, password: true },
  });
  if (!user?.password) return NextResponse.json({ message: GENERIC_MESSAGE });

  const identifier = passwordResetIdentifier(user.id);
  const recentRequest = await prisma.verificationToken.findFirst({
    where: {
      identifier,
      expires: { gt: new Date(Date.now() + PASSWORD_RESET_TOKEN_TTL_MS - 5 * 60 * 1000) },
    },
    select: { token: true },
  });
  if (recentRequest) return NextResponse.json({ message: GENERIC_MESSAGE });

  const { rawToken, tokenHash } = createSecureToken();
  const expiresAt = new Date(Date.now() + PASSWORD_RESET_TOKEN_TTL_MS);
  await prisma.$transaction(async (transaction) => {
    await transaction.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${identifier}))`;
    await transaction.verificationToken.deleteMany({ where: { identifier } });
    await transaction.verificationToken.create({
      data: { identifier, token: tokenHash, expires: expiresAt },
    });
  });

  const resetUrl = new URL("/redefinir-senha", getAppBaseUrl());
  resetUrl.searchParams.set("token", rawToken);
  const sent = await sendEmail({
    to: user.email,
    ...buildPasswordResetEmail({ name: user.name, resetUrl: resetUrl.toString(), expiresAt }),
    idempotencyKey: `password-reset-${tokenHash}`,
  });
  if (!sent) {
    console.error("[auth.forgot-password] email delivery failed", { userId: user.id });
    await prisma.verificationToken.deleteMany({ where: { token: tokenHash } });
  }

  return NextResponse.json({ message: GENERIC_MESSAGE });
}
