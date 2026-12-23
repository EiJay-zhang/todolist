"use client";

import { useState, type FormEvent } from "react";
import { api, errorMessage } from "@/lib/client-api";
import { rememberDesktopToken } from "@/lib/runtime";

export function AuthForm({
  mode,
  onReady,
}: {
  mode: "setup" | "login" | "recover";
  onReady: (recoveryCode: string | null) => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setError(null);
    try {
      const path = mode === "setup" ? "/api/auth/setup" : mode === "recover" ? "/api/auth/recover" : "/api/auth/login";
      const payload = await api<{ recoveryCode?: string; token?: string }>(path, {
        method: "POST",
        body: JSON.stringify(
          mode === "recover"
            ? {
                email: form.get("email"),
                code: form.get("code"),
                password: form.get("password"),
                confirm: form.get("confirm"),
              }
            : {
                email: form.get("email"),
                password: form.get("password"),
                confirm: form.get("confirm"),
              },
        ),
      });
      rememberDesktopToken(payload);
      onReady(payload.recoveryCode ?? null);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={(event) => void onSubmit(event)} className="space-y-4">
      <div className="space-y-2">
        <label htmlFor="email" className="text-sm font-medium">
          邮箱
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          required
          className="w-full rounded-xl border border-zinc-200 bg-white/90 px-3 py-2 text-sm shadow-sm outline-none transition focus:border-zinc-400 focus:ring-4 focus:ring-zinc-200/80 dark:border-zinc-800 dark:bg-zinc-950 dark:focus:ring-zinc-800"
        />
      </div>
      {mode === "recover" ? (
        <div className="space-y-2">
          <label htmlFor="code" className="text-sm font-medium">
            恢复码
          </label>
          <input
            id="code"
            name="code"
            required
            autoComplete="off"
            spellCheck={false}
            className="w-full rounded-xl border border-zinc-200 bg-white/90 px-3 py-2 font-mono text-sm shadow-sm outline-none transition focus:border-zinc-400 focus:ring-4 focus:ring-zinc-200/80 dark:border-zinc-800 dark:bg-zinc-950 dark:focus:ring-zinc-800"
          />
        </div>
      ) : null}
      <div className="space-y-2">
        <label htmlFor="password" className="text-sm font-medium">
          {mode === "recover" ? "新密码" : "密码"}
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          required
          minLength={8}
          className="w-full rounded-xl border border-zinc-200 bg-white/90 px-3 py-2 text-sm shadow-sm outline-none transition focus:border-zinc-400 focus:ring-4 focus:ring-zinc-200/80 dark:border-zinc-800 dark:bg-zinc-950 dark:focus:ring-zinc-800"
        />
      </div>
      {mode === "setup" || mode === "recover" ? (
        <div className="space-y-2">
          <label htmlFor="confirm" className="text-sm font-medium">
            确认密码
          </label>
          <input
            id="confirm"
            name="confirm"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            className="w-full rounded-xl border border-zinc-200 bg-white/90 px-3 py-2 text-sm shadow-sm outline-none transition focus:border-zinc-400 focus:ring-4 focus:ring-zinc-200/80 dark:border-zinc-800 dark:bg-zinc-950 dark:focus:ring-zinc-800"
          />
        </div>
      ) : null}
      {error ? (
        <p className="text-sm text-rose-700 dark:text-rose-400">{error}</p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-xl bg-zinc-950 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-zinc-800 disabled:opacity-60 dark:bg-zinc-50 dark:text-zinc-950 dark:hover:bg-white"
      >
        {pending ? "请稍候…" : mode === "setup" ? "创建账号" : mode === "recover" ? "重设密码" : "登录"}
      </button>
    </form>
  );
}
