import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { isAuthError, requireAuth } from "@/app/lib/auth-helpers";
import { prisma } from "@/app/lib/prisma";

const updateSchema = z.discriminatedUnion("section", [
  z.object({
    section: z.literal("profile"),
    name: z.string().trim().min(2, "Informe um nome com pelo menos 2 caracteres.").max(80),
  }),
  z.object({
    section: z.literal("password"),
    currentPassword: z.string().min(6, "Informe sua senha atual."),
    newPassword: z
      .string()
      .min(8, "A nova senha deve ter pelo menos 8 caracteres.")
      .max(128)
      .regex(/[A-Z]/, "Inclua pelo menos uma letra maiúscula.")
      .regex(/[0-9]/, "Inclua pelo menos um número."),
  }),
]);

export async function GET() {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;

  const [user, studio] = await Promise.all([
    prisma.user.findUnique({
      where: { id: ctx.userId },
      select: {
        id: true,
        name: true,
        email: true,
        image: true,
        password: true,
        createdAt: true,
      },
    }),
    prisma.studio.findUnique({
      where: { id: ctx.studioId },
      select: {
        id: true,
        name: true,
        slug: true,
        logoUrl: true,
        plan: true,
        approvalThreshold: true,
        members: {
          orderBy: [{ role: "asc" }, { user: { name: "asc" } }],
          select: {
            id: true,
            userId: true,
            role: true,
            hourlyCost: true,
            billableRate: true,
            weeklyCapacityHours: true,
            user: {
              select: { id: true, name: true, email: true, image: true },
            },
          },
        },
      },
    }),
  ]);

  if (!user || !studio) {
    return NextResponse.json({ error: "Conta ou estúdio não encontrado." }, { status: 404 });
  }

  const { password: storedPassword, ...safeUser } = user;
  return NextResponse.json({
    account: { ...safeUser, hasPassword: Boolean(storedPassword) },
    studio,
    membership: { role: ctx.role, canManageStudio: ctx.role === "ADMIN" },
  });
}

export async function PATCH(request: NextRequest) {
  const ctx = await requireAuth();
  if (isAuthError(ctx)) return ctx;

  const parsed = updateSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }

  if (parsed.data.section === "profile") {
    const user = await prisma.user.update({
      where: { id: ctx.userId },
      data: { name: parsed.data.name },
      select: { id: true, name: true, email: true, image: true },
    });
    return NextResponse.json({ user, message: "Perfil atualizado com sucesso." });
  }

  const user = await prisma.user.findUnique({
    where: { id: ctx.userId },
    select: { password: true },
  });
  if (!user?.password) {
    return NextResponse.json(
      { error: "Esta conta não utiliza senha local." },
      { status: 409 },
    );
  }
  const validPassword = await bcrypt.compare(parsed.data.currentPassword, user.password);
  if (!validPassword) {
    return NextResponse.json({ error: "A senha atual está incorreta." }, { status: 400 });
  }
  if (await bcrypt.compare(parsed.data.newPassword, user.password)) {
    return NextResponse.json(
      { error: "A nova senha deve ser diferente da senha atual." },
      { status: 400 },
    );
  }

  const passwordHash = await bcrypt.hash(parsed.data.newPassword, 12);
  await prisma.$transaction(async (transaction) => {
    await transaction.user.update({
      where: { id: ctx.userId },
      data: { password: passwordHash },
    });
    await transaction.$executeRaw`
      UPDATE "User" SET "authVersion" = "authVersion" + 1 WHERE "id" = ${ctx.userId}
    `;
  });
  return NextResponse.json({
    message: "Senha atualizada com sucesso. Entre novamente para continuar.",
    reauthenticate: true,
  });
}
