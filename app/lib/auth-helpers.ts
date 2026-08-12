import { auth } from "@/auth";
import { prisma } from "./prisma";
import { NextResponse } from "next/server";
import { getProjectAccessPolicy, isProjectLockedByBilling } from "./billing";

export type AuthContext = {
  userId: string;
  studioId: string;
  role: string;
};

/** Validates session + studio membership, returns context or a 401/403 response */
export async function requireAuth(): Promise<AuthContext | NextResponse> {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const member = await prisma.studioMember.findUnique({
    where: { userId: session.user.id },
    select: { studioId: true, role: true },
  });

  if (!member) {
    return NextResponse.json(
      { error: "Usuário não pertence a nenhum estúdio" },
      { status: 403 }
    );
  }

  const sessionAuthVersion = (
    session.user as typeof session.user & { authVersion?: unknown }
  ).authVersion;
  const [authState] = await prisma.$queryRaw<Array<{ authVersion: number }>>`
    SELECT "authVersion" FROM "User" WHERE "id" = ${session.user.id} LIMIT 1
  `;
  if (!authState || sessionAuthVersion !== authState.authVersion) {
    return NextResponse.json(
      { error: "Sua sessão expirou. Entre novamente.", code: "SESSION_REVOKED" },
      { status: 401 },
    );
  }

  return {
    userId: session.user.id,
    studioId: member.studioId,
    role: member.role,
  };
}

/** Returns true if ctx is an error response */
export function isAuthError(ctx: AuthContext | NextResponse): ctx is NextResponse {
  return ctx instanceof NextResponse;
}

/** Checks if user is ADMIN */
export function requireAdmin(ctx: AuthContext): NextResponse | null {
  if (ctx.role !== "ADMIN") {
    return NextResponse.json({ error: "Permissão negada" }, { status: 403 });
  }
  return null;
}

/**
 * Billing is normally restricted to studio administrators. Legacy studios
 * created without any administrator may use their current member as a safe
 * recovery path, otherwise they would be unable to subscribe at all.
 */
export async function canManageBilling(ctx: AuthContext): Promise<boolean> {
  if (ctx.role === "ADMIN") return true;

  const adminCount = await prisma.studioMember.count({
    where: { studioId: ctx.studioId, role: "ADMIN" },
  });
  return adminCount === 0;
}

export async function requireBillingAccess(ctx: AuthContext): Promise<NextResponse | null> {
  if (await canManageBilling(ctx)) return null;

  return NextResponse.json(
    {
      error: "Apenas administradores do estúdio podem gerenciar a assinatura.",
      code: "BILLING_PERMISSION_REQUIRED",
    },
    { status: 403 },
  );
}

/** Validates that a project belongs to the user's studio */
export async function requireProjectAccess(projectId: string, studioId: string) {
  const project = await prisma.project.findFirst({
    where: { id: projectId, studioId },
    select: { id: true, studioId: true, status: true, isPriority: true },
  });
  if (!project) {
    return NextResponse.json(
      { error: "Projeto não encontrado" },
      { status: 404 }
    );
  }
  // Projetos sem membros explícitos continuam usando o acesso legado do
  // escritório. Assim que alguém é atribuído, apenas membros do projeto (ou
  // administradores do estúdio) podem acessar as rotas protegidas.
  const billingPolicy = await getProjectAccessPolicy(studioId);
  if (isProjectLockedByBilling(project, billingPolicy)) {
    return NextResponse.json(
      {
        error: "Este projeto foi bloqueado porque o pagamento da assinatura está pendente. Marque-o como prioridade ou regularize o pagamento para continuar.",
        code: "PROJECT_LOCKED_PAYMENT_REQUIRED",
        paymentPaused: true,
        priorityLimit: billingPolicy.priorityLimit,
      },
      { status: 403 },
    );
  }

  const session = await auth();
  const userId = session?.user?.id;
  const assignedCount = await prisma.projectMember.count({ where: { projectId } });
  if (assignedCount && userId) {
    const [assignment, studioMember] = await Promise.all([
      prisma.projectMember.findUnique({ where: { projectId_userId: { projectId, userId } }, select: { id: true } }),
      prisma.studioMember.findUnique({ where: { userId }, select: { role: true } }),
    ]);
    if (!assignment && studioMember?.role !== "ADMIN") return NextResponse.json({ error: "Você não possui acesso a este projeto." }, { status: 403 });
  }
  return project;
}
