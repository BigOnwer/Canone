import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { hashSecureToken, parsePasswordResetIdentifier } from "@/app/lib/auth-tokens";
import { buildPasswordChangedNotice, sendEmail } from "@/app/lib/email";
import { prisma } from "@/app/lib/prisma";

const schema = z.object({
  token: z.string().min(32).max(256),
  newPassword: z
    .string()
    .min(8, "A senha deve ter pelo menos 8 caracteres.")
    .max(128)
    .regex(/[A-Z]/, "Inclua pelo menos uma letra maiúscula.")
    .regex(/[0-9]/, "Inclua pelo menos um número."),
});

export async function POST(request: NextRequest) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }

  const tokenHash = hashSecureToken(parsed.data.token);
  const token = await prisma.verificationToken.findUnique({ where: { token: tokenHash } });
  const identity = token ? parsePasswordResetIdentifier(token.identifier) : null;
  if (!token || !identity || token.expires <= new Date()) {
    if (token) await prisma.verificationToken.deleteMany({ where: { token: tokenHash } });
    return NextResponse.json(
      { error: "Este link é inválido ou expirou. Solicite uma nova redefinição." },
      { status: 410 },
    );
  }

  const user = await prisma.user.findUnique({
    where: { id: identity.userId },
    select: { email: true, name: true },
  });
  if (!user) {
    await prisma.verificationToken.deleteMany({ where: { token: tokenHash } });
    return NextResponse.json(
      { error: "Este link não é mais válido. Solicite uma nova redefinição." },
      { status: 410 },
    );
  }

  const passwordHash = await bcrypt.hash(parsed.data.newPassword, 12);
  try {
    await prisma.$transaction(async (transaction) => {
      await transaction.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${token.identifier}))`;
      const freshToken = await transaction.verificationToken.findUnique({ where: { token: tokenHash } });
      if (!freshToken || freshToken.expires <= new Date()) throw new Error("TOKEN_EXPIRED");

      await transaction.user.update({
        where: { id: identity.userId },
        data: { password: passwordHash },
      });
      await transaction.$executeRaw`
        UPDATE "User" SET "authVersion" = "authVersion" + 1 WHERE "id" = ${identity.userId}
      `;
      await transaction.verificationToken.deleteMany({ where: { identifier: token.identifier } });
      await transaction.session.deleteMany({ where: { userId: identity.userId } });
    });
  } catch (error) {
    if (error instanceof Error && error.message === "TOKEN_EXPIRED") {
      return NextResponse.json({ error: "Este link não é mais válido." }, { status: 410 });
    }
    throw error;
  }

  const noticeSent = await sendEmail({
    to: user.email,
    ...buildPasswordChangedNotice({ name: user.name }),
    idempotencyKey: `password-changed-${tokenHash}`,
  });
  if (!noticeSent) {
    console.error("[auth.reset-password] password changed notice failed", {
      userId: identity.userId,
    });
  }

  return NextResponse.json({ message: "Senha redefinida com sucesso. Você já pode entrar." });
}
