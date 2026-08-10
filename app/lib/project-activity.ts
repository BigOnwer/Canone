import { prisma } from "@/app/lib/prisma";
import { Prisma } from "@/app/generated/prisma/client";

export async function recordProjectActivity(input: {
  projectId: string;
  actorId?: string | null;
  type: string;
  message: string;
  metadata?: Record<string, unknown>;
}) {
  return prisma.projectActivity.create({
    data: {
      projectId: input.projectId,
      actorId: input.actorId ?? null,
      type: input.type,
      message: input.message,
      metadata: input.metadata as Prisma.InputJsonValue | undefined,
    },
  });
}
