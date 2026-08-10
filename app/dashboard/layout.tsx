import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/app/lib/prisma";
import StudioInvitationsGate from "@/app/components/StudioInvitationsGate";

export default async function DashboardLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const session = await auth();
  if (!session?.user?.id || !session.user.email) redirect("/login");

  const membership = await prisma.studioMember.findUnique({
    where: { userId: session.user.id },
    select: { id: true },
  });

  if (!membership) {
    return <StudioInvitationsGate userName={session.user.name} userEmail={session.user.email} />;
  }


  const sessionAuthVersion = (
    session.user as typeof session.user & { authVersion?: unknown }
  ).authVersion;
  const [authState] = await prisma.$queryRaw<Array<{ authVersion: number }>>`
    SELECT "authVersion" FROM "User" WHERE "id" = ${session.user.id} LIMIT 1
  `;
  if (!authState || sessionAuthVersion !== authState.authVersion) redirect("/login");

  return children;
}
