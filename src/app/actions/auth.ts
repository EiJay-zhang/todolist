"use server";

import { Prisma } from "@prisma/client";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/password";
import { createSession, deleteSession } from "@/lib/session";
import {
  normalizeEmail,
  readPassword,
  validateCredentials,
} from "@/lib/validators";

export type AuthFormState = {
  error?: string;
};

function databaseErrorMessage(error: unknown): string | null {
  if (
    error instanceof Prisma.PrismaClientInitializationError ||
    (error instanceof Prisma.PrismaClientKnownRequestError &&
      ["P1000", "P1001", "P1017"].includes(error.code))
  ) {
    return "暂时连不上数据库。先启动 Postgres，并确认 DATABASE_URL。";
  }
  return null;
}

export async function setupAccount(
  _state: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const email = normalizeEmail(formData.get("email"));
  const password = readPassword(formData.get("password"));
  const confirm = readPassword(formData.get("confirm"));
  const invalid = validateCredentials(email, password);
  if (invalid) {
    return { error: invalid };
  }
  if (password !== confirm) {
    return { error: "两次密码不一致" };
  }

  try {
    const existing = await prisma.user.findFirst({ select: { id: true } });
    if (existing) {
      return { error: "已经创建过账号，请直接登录" };
    }

    const user = await prisma.user.create({
      data: {
        email,
        passwordHash: await hashPassword(password),
      },
      select: { id: true },
    });
    await createSession(user.id);
  } catch (error) {
    const message = databaseErrorMessage(error);
    if (message) {
      return { error: message };
    }
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return { error: "这个邮箱已经有账号了" };
    }
    throw error;
  }

  redirect("/");
}

export async function login(
  _state: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const email = normalizeEmail(formData.get("email"));
  const password = readPassword(formData.get("password"));
  const invalid = validateCredentials(email, password);
  if (invalid) {
    return { error: invalid };
  }

  try {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !(await verifyPassword(password, user.passwordHash))) {
      return { error: "邮箱或密码不正确" };
    }
    await createSession(user.id);
  } catch (error) {
    const message = databaseErrorMessage(error);
    if (message) {
      return { error: message };
    }
    throw error;
  }

  redirect("/");
}

export async function logout() {
  await deleteSession();
  redirect("/login");
}
