import { Prisma } from "@prisma/client";

export function databaseErrorMessage(error: unknown): string | null {
  if (
    error instanceof Prisma.PrismaClientInitializationError ||
    (error instanceof Prisma.PrismaClientKnownRequestError &&
      ["P1000", "P1001", "P1017"].includes(error.code))
  ) {
    return "暂时连不上数据库。先启动 Postgres，并确认 DATABASE_URL。";
  }
  return null;
}
