import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/session-cookie";

const publicApi = new Set([
  "/api/auth/session",
  "/api/auth/login",
  "/api/auth/setup",
  "/api/auth/recover",
  "/api/auth/logout",
  "/api/auth/wechat",
  "/api/auth/wechat/bind",
  "/api/auth/wechat/setup",
]);

export function proxy(request: NextRequest) {
  const hasSession = Boolean(request.cookies.get(SESSION_COOKIE)?.value);
  const hasBearer = (request.headers.get("authorization") ?? "").toLowerCase().startsWith("bearer ");
  const { pathname } = request.nextUrl;

  if (pathname.startsWith("/api/")) {
    if (!hasSession && !hasBearer && !publicApi.has(pathname)) {
      return NextResponse.json(
        { error: "请先登录" },
        { status: 401, headers: { "Cache-Control": "no-store" } },
      );
    }
    return NextResponse.next();
  }

  if (process.env.NEXT_PUBLIC_DESKTOP !== "1" && !hasSession && pathname !== "/login") {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
