import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { hashSecureToken, parseEmailChangeIdentifier } from "@/app/lib/auth-tokens";
import { buildEmailChangedNotice, sendEmail } from "@/app/lib/email";
import { prisma } from "@/app/lib/prisma";

const schema = z.object({ token: z.string().min(32).max(256) });

export async function POST(request: NextRequest) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Link de verificação inválido." }, { status: 400 });
  }

  const tokenHash = hashSecureToken(parsed.data.token);
  const token = await prisma.verificationToken.findUnique({ where: { token: tokenHash } });
  const identity = token ? parseEmailChangeIdentifier(token.identifier) : null;
  if (!token || !identity || token.expires <= new Date()) {
    if (token) await prisma.verificationToken.deleteMany({ where: { token: tokenHash } });
    return NextResponse.json(
      { error: "Este link é inválido ou expirou. Solicite uma nova alteração nas configurações." },
      { status: 410 },
    );
  }

  let userName: string | null = null;
  try {
    await prisma.$transaction(async (transaction) => {
      await transaction.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${`email-change:${identity.userId}`}))`;
      const freshToken = await transaction.verificationToken.findUnique({ where: { token: tokenHash } });
      if (!freshToken || freshToken.expires <= new Date()) throw new Error("TOKEN_EXPIRED");

      const user = await transaction.user.findUnique({
        where: { id: identity.userId },
        select: { name: true, email: true },
      });
      if (!user || user.email.toLowerCase() !== identity.oldEmail.toLowerCase()) {
        throw new Error("STALE_TOKEN");
      }
      const conflict = await transaction.user.findUnique({
        where: { email: identity.newEmail },
        select: { id: true },
      });
      if (conflict && conflict.id !== identity.userId) throw new Error("EMAIL_IN_USE");

      userName = user.name;
      await transaction.user.update({
        where: { id: identity.userId },
        data: {
          email: identity.newEmail,
          emailVerified: new Date(),
        },
      });
      await transaction.$executeRaw`
        UPDATE "User" SET "authVersion" = "authVersion" + 1 WHERE "id" = ${identity.userId}
      `;
      await transaction.verificationToken.deleteMany({
        where: { identifier: { startsWith: `email-change:${identity.userId}:` } },
      });
    });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    if (code === "EMAIL_IN_USE") {
      return NextResponse.json({ error: "Este email já está vinculado a outra conta." }, { status: 409 });
    }
    if (code === "TOKEN_EXPIRED" || code === "STALE_TOKEN") {
      return NextResponse.json({ error: "Este link não é mais válido." }, { status: 410 });
    }
    throw error;
  }

  await sendEmail({
    to: identity.oldEmail,
    ...buildEmailChangedNotice({
      name: userName,
      oldEmail: identity.oldEmail,
      newEmail: identity.newEmail,
    }),
    idempotencyKey: `email-changed-${tokenHash}`,
  });

  return NextResponse.json({
    message: "Email alterado com sucesso. Entre novamente usando o novo endereço.",
    newEmail: identity.newEmail,
  });
}
