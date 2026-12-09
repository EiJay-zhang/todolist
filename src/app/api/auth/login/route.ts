import { normalizeEmail, readPassword, validateCredentials } from "@/lib/validators";
import { prisma } from "@/lib/db";
import { verifyPassword } from "@/lib/password";
import { createSession } from "@/lib/session";
import { jsonData, jsonError, readJsonObject, respondError } from "@/lib/http";

export async function POST(request: Request) {
  const body = await readJsonObject(request);
  if (!body) {
    return jsonError("请求格式不正确", 400);
  }

  const email = normalizeEmail(typeof body.email === "string" ? body.email : null);
  const password = readPassword(typeof body.password === "string" ? body.password : null);
  const invalid = validateCredentials(email, password);
  if (invalid) {
    return jsonError(invalid, 400);
  }

  try {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !(await verifyPassword(password, user.passwordHash))) {
      return jsonError("邮箱或密码不正确", 401);
    }
    await createSession(user.id);
    return jsonData({ ok: true });
  } catch (error) {
    return respondError(error);
  }
}
