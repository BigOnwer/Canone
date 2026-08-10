import { handlers } from "@/auth";

// Force Node.js runtime — required for Prisma + bcrypt
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const { GET, POST } = handlers;
