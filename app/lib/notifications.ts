import { Prisma } from "@/app/generated/prisma/client";
import { prisma } from "@/app/lib/prisma";
import { sendEmail } from "@/app/lib/email";

interface NotificationInput {
  userId: string;
  projectId?: string;
  type: string;
  title: string;
  body: string;
  data?: Record<string, unknown>;
  email?: string | null;
}

interface StudioNotificationInput extends Omit<NotificationInput, "userId" | "email"> {
  studioId?: string;
  projectId: string;
}

const jsonData = (data?: Record<string, unknown>) => data as Prisma.InputJsonValue | undefined;

export async function notifyUser(input: NotificationInput) {
  const notification = await prisma.notification.create({
    data: {
      userId: input.userId,
      projectId: input.projectId,
      type: input.type,
      title: input.title,
      body: input.body,
      data: jsonData(input.data),
    },
  });
  if (input.email) {
    await sendEmail({ to: input.email, subject: `[Canonê] ${input.title}`, text: input.body, html: `<p>${input.body}</p>` });
  }
  return notification;
}

export async function notifyProjectStudio(input: StudioNotificationInput) {
  try {
    const project = await prisma.project.findUnique({
      where: { id: input.projectId },
      select: { studioId: true },
    });
    const studioId = input.studioId ?? project?.studioId;
    if (!studioId) return 0;

    const members = await prisma.studioMember.findMany({
      where: { studioId },
      select: { userId: true },
    });
    if (members.length === 0) return 0;

    const result = await prisma.notification.createMany({
      data: members.map((member) => ({
        userId: member.userId,
        projectId: input.projectId,
        type: input.type,
        title: input.title,
        body: input.body,
        data: jsonData(input.data),
      })),
    });
    return result.count;
  } catch (error) {
    console.error("[notifications] Falha ao criar notificações do estúdio:", error);
    return 0;
  }
}
