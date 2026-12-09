import { NextResponse } from "next/server";
import { getCurrentUser, type CurrentUser } from "@/lib/auth";
import { databaseErrorMessage } from "@/lib/db-error";

function json(body: unknown, status: number) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export function jsonError(message: string, status: number) {
  return json({ error: message }, status);
}

export function jsonData(body: Record<string, unknown>, status = 200) {
  return json(body, status);
}

export function respondError(error: unknown) {
  const message = databaseErrorMessage(error);
  if (message) {
    return jsonError(message, 503);
  }
  throw error;
}

export async function readJsonObject(
  request: Request,
): Promise<Record<string, unknown> | null> {
  try {
    const value: unknown = await request.json();
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      return null;
    }
    return value as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function validId(id: string): boolean {
  return /^[a-z0-9]+$/i.test(id) && id.length <= 64;
}

export async function requireApiUser(): Promise<
  { ok: true; user: CurrentUser } | { ok: false; response: NextResponse }
> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { ok: false, response: jsonError("请先登录", 401) };
    }
    return { ok: true, user };
  } catch (error) {
    return { ok: false, response: respondError(error) };
  }
}
