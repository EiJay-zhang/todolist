"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { useQuery } from "@/components/use-query";
import { clearApiBase, clearAuthToken, isDesktopApp } from "@/lib/runtime";

type SessionResponse = { email: string | null };
type Mode = "setup" | "login" | "recover";

export function LoginPanel() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const session = useQuery<SessionResponse>("/api/auth/session");
  const requested = searchParams.get("mode");
  const mode: Mode = requested === "setup" ? "setup" : requested === "recover" ? "recover" : "login";
  const [recoveryCode, setRecoveryCode] = useState<string | null>(null);

  useEffect(() => {
    if (session.data?.email && !recoveryCode) {
      router.push("/");
    }
  }, [recoveryCode, router, session.data]);

  if (recoveryCode) {
    return <RecoveryNotice code={recoveryCode} onContinue={() => router.push("/")} />;
  }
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

  function show(next: Mode) {
    const query = next === "login" ? "/login" : `/login?mode=${next}`;
    router.replace(query, { scroll: false });
  }

  const title = mode === "setup" ? "创建账号" : mode === "recover" ? "重设密码" : "登录";
  const hint =
    mode === "setup"
      ? "填写邮箱和密码。创建后会给你一个恢复码，请记下来。"
      : mode === "recover"
        ? "自托管没有邮件。用创建账号或账号页生成的恢复码重设密码。"
        : "使用你的邮箱和密码进入待办列表。";

  return (
    <section className="space-y-4 border-t border-zinc-200/80 pt-6 dark:border-zinc-800">
      <div className="space-y-1">
        <h2 className="text-sm font-medium">{title}</h2>
        <p className="text-sm leading-6 text-zinc-600 dark:text-zinc-400">{hint}</p>
      </div>
      <AuthForm
        key={mode}
        mode={mode}
        onReady={(code) => {
          if (code) {
            setRecoveryCode(code);
            return;
          }
          router.push("/");
          router.refresh();
        }}
      />
      <div className="flex flex-wrap gap-x-4 gap-y-2">
        {mode !== "login" ? (
          <button
            type="button"
            onClick={() => show("login")}
            className="text-sm text-zinc-600 underline-offset-4 hover:underline dark:text-zinc-400"
          >
            去登录
          </button>
        ) : (
          <button
            type="button"
            onClick={() => show("setup")}
            className="text-sm text-zinc-600 underline-offset-4 hover:underline dark:text-zinc-400"
          >
            还没有账号？创建账号
          </button>
        )}
        {mode !== "recover" ? (
          <button
            type="button"
            onClick={() => show("recover")}
            className="text-sm text-zinc-600 underline-offset-4 hover:underline dark:text-zinc-400"
          >
            忘记密码
          </button>
        ) : null}
        {isDesktopApp() ? (
          <button
            type="button"
            onClick={() => {
              clearAuthToken();
              clearApiBase();
            }}
            className="text-sm text-zinc-600 underline-offset-4 hover:underline dark:text-zinc-400"
          >
            更换服务器
          </button>
        ) : null}
      </div>
    </section>
  );
}

function RecoveryNotice({ code, onContinue }: { code: string; onContinue: () => void }) {
  return (
    <section className="space-y-4 border-t border-zinc-200/80 pt-6 dark:border-zinc-800">
      <div className="space-y-1">
        <h2 className="text-sm font-medium">记下恢复码</h2>
        <p className="text-sm leading-6 text-zinc-600 dark:text-zinc-400">
          这个码只显示一次。以后忘记密码，用它在登录页重设。旧的恢复码已经失效。
        </p>
      </div>
      <p className="rounded-xl border border-zinc-200 bg-white/80 px-3 py-3 font-mono text-sm tracking-wide dark:border-zinc-800 dark:bg-zinc-950">
        {code}
      </p>
      <button
        type="button"
        onClick={onContinue}
        className="w-full rounded-xl bg-zinc-950 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-zinc-800 dark:bg-zinc-50 dark:text-zinc-950 dark:hover:bg-white"
      >
        我已记下，进入
      </button>
    </section>
  );
}
