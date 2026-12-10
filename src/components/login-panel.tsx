"use client";

import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { useQuery } from "@/components/use-query";

type SessionResponse = { email: string | null };
type Mode = "setup" | "login";

export function LoginPanel() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const session = useQuery<SessionResponse>("/api/auth/session");
  const mode: Mode = searchParams.get("mode") === "setup" ? "setup" : "login";

  useEffect(() => {
    if (session.data?.email) {
      router.push("/");
    }
  }, [router, session.data]);

  if (session.loading || session.data?.email) {
    return <p className="text-sm text-zinc-500">加载中…</p>;
  }
  if (session.error || !session.data) {
    return (
      <p className="text-sm text-rose-700 dark:text-rose-400">
        {session.error ?? "请求失败"}
      </p>
    );
  }

  const creating = mode === "setup";

  function show(next: Mode) {
    router.replace(next === "setup" ? "/login?mode=setup" : "/login", { scroll: false });
  }

  return (
    <section className="space-y-4 border-t border-zinc-200/80 pt-6 dark:border-zinc-800">
      <div className="space-y-1">
        <h2 className="text-sm font-medium">{creating ? "创建账号" : "登录"}</h2>
        <p className="text-sm leading-6 text-zinc-600 dark:text-zinc-400">
          {creating
            ? "填写邮箱和密码。创建后会直接进入待办列表。"
            : "使用你的邮箱和密码进入待办列表。"}
        </p>
      </div>
      <AuthForm key={mode} mode={mode} />
      <button
        type="button"
        onClick={() => show(creating ? "login" : "setup")}
        className="text-sm text-zinc-600 underline-offset-4 hover:underline dark:text-zinc-400"
      >
        {creating ? "已有账号？去登录" : "还没有账号？创建账号"}
      </button>
    </section>
  );
}
