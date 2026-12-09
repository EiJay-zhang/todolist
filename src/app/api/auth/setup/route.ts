import { Prisma } from "@prisma/client";
import { hashPassword } from "@/lib/password";
import { prisma } from "@/lib/db";
import { createSession } from "@/lib/session";
import { jsonData, jsonError, readJsonObject, respondError } from "@/lib/http";
import {
  normalizeEmail,
  readPassword,
  validateCredentials,
} from "@/lib/validators";

export async function POST(request: Request) {
  const body = await readJsonObject(request);
  if (!body) {
    return jsonError("请求格式不正确", 400);
  }

  const email = normalizeEmail(typeof body.email === "string" ? body.email : null);
  const password = readPassword(typeof body.password === "string" ? body.password : null);
  const confirm = readPassword(typeof body.confirm === "string" ? body.confirm : null);
  const invalid = validateCredentials(email, password);
  if (invalid) {
    return jsonError(invalid, 400);
  }
  if (password !== confirm) {
    return jsonError("两次密码不一致", 400);
  }

  try {
    const existing = await prisma.user.findFirst({ select: { id: true } });
    if (existing) {
      return jsonError("已经创建过账号，请直接登录", 409);
    }

    const user = await prisma.user.create({
      data: { email, passwordHash: await hashPassword(password) },
      select: { id: true },
    });
    await createSession(user.id);
    return jsonData({ ok: true }, 201);
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return jsonError("这个邮箱已经有账号了", 409);
    }
    return respondError(error);
  }
}
