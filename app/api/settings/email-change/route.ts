import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  createSecureToken,
  EMAIL_CHANGE_TOKEN_TTL_MS,
  emailChangeIdentifier,
} from "@/app/lib/auth-tokens";
import { getAppBaseUrl } from "@/app/lib/app-url";
import { buildEmailChangeVerificationEmail, sendEmail } from "@/app/lib/email";
import { isAuthError, requireAuth } from "@/app/lib/auth-helpers";
import { prisma } from "@/app/lib/prisma";

const requestSchema = z.object({
  newEmail: z.string().trim().email("Informe um email válido."),
  currentPassword: z.string().min(6, "Informe sua senha atual."),
});

export async function POST(request: NextRequest) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;

  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }
  const newEmail = parsed.data.newEmail.toLowerCase();
  const user = await prisma.user.findUnique({
    where: { id: ctx.userId },
    select: { name: true, email: true, password: true },
  });
  if (!user?.password) {
    return NextResponse.json({ error: "Esta conta não utiliza senha local." }, { status: 409 });
  }
  if (!(await bcrypt.compare(parsed.data.currentPassword, user.password))) {
    return NextResponse.json({ error: "A senha atual está incorreta." }, { status: 400 });
  }
  if (newEmail === user.email.toLowerCase()) {
    return NextResponse.json({ error: "Este já é o email atual da conta." }, { status: 409 });
  }
  if (await prisma.user.findUnique({ where: { email: newEmail }, select: { id: true } })) {
    return NextResponse.json({ error: "Este email já está vinculado a outra conta." }, { status: 409 });
  }

  const prefix = `email-change:${ctx.userId}:`;
  const recentRequest = await prisma.verificationToken.findFirst({
    where: {
      identifier: { startsWith: prefix },
      expires: { gt: new Date(Date.now() + EMAIL_CHANGE_TOKEN_TTL_MS - 2 * 60 * 1000) },
    },
    select: { token: true },
  });
  if (recentRequest) {
    return NextResponse.json(
      { error: "Aguarde alguns minutos antes de solicitar outro email." },
      { status: 429 },
    );
  }

  const { rawToken, tokenHash } = createSecureToken();
  const expiresAt = new Date(Date.now() + EMAIL_CHANGE_TOKEN_TTL_MS);
  const identifier = emailChangeIdentifier(ctx.userId, newEmail, user.email.toLowerCase());

  try {
    await prisma.$transaction(async (transaction) => {
      await transaction.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${`email-change:${ctx.userId}`}))`;
      const conflict = await transaction.user.findUnique({
        where: { email: newEmail },
        select: { id: true },
      });
      if (conflict) throw new Error("EMAIL_IN_USE");
      await transaction.verificationToken.deleteMany({ where: { identifier: { startsWith: prefix } } });
      await transaction.verificationToken.create({
        data: { identifier, token: tokenHash, expires: expiresAt },
      });
    });
  } catch (error) {
    if (error instanceof Error && error.message === "EMAIL_IN_USE") {
      return NextResponse.json({ error: "Este email já está vinculado a outra conta." }, { status: 409 });
    }
    throw error;
  }

  const verificationUrl = new URL("/verificar-email", getAppBaseUrl());
  verificationUrl.searchParams.set("token", rawToken);
  const sent = await sendEmail({
    to: newEmail,
    ...buildEmailChangeVerificationEmail({
      name: user.name,
      newEmail,
      verificationUrl: verificationUrl.toString(),
      expiresAt,
    }),
    idempotencyKey: `email-change-${tokenHash}`,
  });
  if (!sent) {
    await prisma.verificationToken.deleteMany({ where: { token: tokenHash } });
    return NextResponse.json(
      { error: "Não foi possível enviar a verificação. Tente novamente mais tarde." },
      { status: 502 },
    );
  }

  return NextResponse.json({
    message: `Enviamos um link de confirmação para ${newEmail}.`,
    expiresAt,
  });
}
