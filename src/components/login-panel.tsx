"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { useQuery } from "@/components/use-query";

type SessionResponse = { email: string | null; hasAccount: boolean };

export function LoginPanel() {
  const router = useRouter();
  const session = useQuery<SessionResponse>("/api/auth/session");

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

  const hasAccount = session.data.hasAccount;
  return (
    <section className="space-y-4 border-t border-zinc-200/80 pt-6 dark:border-zinc-800">
      <div className="space-y-1">
        <h2 className="text-sm font-medium">{hasAccount ? "登录" : "创建账号"}</h2>
        <p className="text-sm leading-6 text-zinc-600 dark:text-zinc-400">
          {hasAccount
            ? "使用你的邮箱和密码进入待办列表。"
            : "这是第一次使用。创建唯一账号后，之后只能登录。"}
        </p>
      </div>
      <AuthForm mode={hasAccount ? "login" : "setup"} />
    </section>
  );
}
