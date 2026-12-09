import { prisma } from "@/lib/db";

export type DbHealth =
  | { status: "ok"; latencyMs: number }
  | { status: "error"; message: string }
  | { status: "skipped"; message: string };

export async function checkDatabase(): Promise<DbHealth> {
  if (!process.env.DATABASE_URL) {
    return {
      status: "skipped",
      message: "DATABASE_URL is not set",
    };
  }

  const started = Date.now();

  try {
    await prisma.$queryRaw`SELECT 1`;
    return { status: "ok", latencyMs: Date.now() - started };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown database error";
    return { status: "error", message };
  }
}
