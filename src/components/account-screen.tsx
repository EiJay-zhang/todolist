"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AppFrame } from "@/components/app-frame";
import { ServerSetup } from "@/components/server-setup";
import { useQuery } from "@/components/use-query";
import { api, apiBlob, ApiError, downloadBlob, errorMessage } from "@/lib/client-api";
import { apiBase, authToken, isDesktopApp } from "@/lib/runtime";

type SessionResponse = { email: string | null };

const fieldClass =
  "w-full rounded-xl border border-zinc-200 bg-white/90 px-3 py-2 text-sm shadow-sm outline-none transition focus:border-zinc-400 focus:ring-4 focus:ring-zinc-200/80 dark:border-zinc-800 dark:bg-zinc-950 dark:focus:ring-zinc-800";

function ExportSection() {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [importing, setImporting] = useState(false);
  const [imported, setImported] = useState<string | null>(null);

  async function onExport() {
    setPending(true);
    setError(null);
    try {
      const blob = await apiBlob("/api/export");
      await downloadBlob(blob, "记事.json");
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "导出失败");
    } finally {
      setPending(false);
    }
  }

  async function onImport(file: File) {
    setImporting(true);
    setError(null);
    setImported(null);
    try {
      const payload: unknown = JSON.parse(await file.text());
      const result = await api<{ imported: number; skipped: number }>("/api/import", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setImported(`导入了 ${result.imported} 条，跳过 ${result.skipped} 条。`);
    } catch (caught) {
      setError(caught instanceof SyntaxError ? "文件不是 JSON" : errorMessage(caught));
    } finally {
      setImporting(false);
    }
  }

  return (
    <section className="mt-10 space-y-4 border-t border-zinc-200/80 pt-8 dark:border-zinc-800">
      <div className="space-y-1">
        <h2 className="text-sm font-medium">备份</h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          下载这个账号的待办、备忘录、随记、日记、攻略、日子、账单和账号密码。文件是 JSON，随记里的图片也会带上。登录密码不会写进去，记下的账号密码会写进去。导回来时，会补上文件里还没有的记录，已经有的会跳过。
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={pending}
          onClick={() => void onExport()}
          className="rounded-xl bg-zinc-950 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-zinc-800 disabled:opacity-60 dark:bg-zinc-50 dark:text-zinc-950 dark:hover:bg-white"
        >
          {pending ? "请稍候…" : "导出我的数据"}
        </button>
        <label className="cursor-pointer rounded-xl border border-zinc-200 bg-white/80 px-4 py-2 text-sm text-zinc-700 shadow-sm transition hover:bg-white dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
          {importing ? "请稍候…" : "导入 JSON"}
          <input
            type="file"
            accept="application/json,.json"
            disabled={importing}
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) {
                void onImport(file);
              }
            }}
          />
        </label>
      </div>
      {imported ? <p className="text-sm text-zinc-500">{imported}</p> : null}
      {error ? <p className="text-sm text-rose-700 dark:text-rose-400">{error}</p> : null}
    </section>
  );
}

function RecoverySection() {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [code, setCode] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setPending(true);
    setError(null);
    setCode(null);
    try {
      const payload = await api<{ recoveryCode: string }>("/api/auth/recovery", {
        method: "POST",
        body: JSON.stringify({ password: new FormData(form).get("password") }),
      });
      setCode(payload.recoveryCode);
      form.reset();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="mt-10 space-y-4 border-t border-zinc-200/80 pt-8 dark:border-zinc-800">
      <div className="space-y-1">
        <h2 className="text-sm font-medium">恢复码</h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          自托管没有邮件，用恢复码重设密码。还没有恢复码时，先在这里生成。新的码只显示一次，旧的会失效。
        </p>
      </div>
      <form onSubmit={(event) => void onSubmit(event)} className="space-y-3">
        <label className="block space-y-2">
          <span className="text-sm">当前密码</span>
          <input name="password" type="password" required autoComplete="current-password" className={fieldClass} />
        </label>
        {error ? <p className="text-sm text-rose-700 dark:text-rose-400">{error}</p> : null}
        {code ? (
          <p className="rounded-xl border border-zinc-200 bg-white/80 px-3 py-3 font-mono text-sm tracking-wide dark:border-zinc-800 dark:bg-zinc-950">
            {code}
          </p>
        ) : null}
        <SaveButton pending={pending} label="生成恢复码" />
      </form>
    </section>
  );
}

function ServerSection() {
  const router = useRouter();
  return (
    <section className="mt-10 space-y-4 border-t border-zinc-200/80 pt-8 dark:border-zinc-800">
      <div className="space-y-1">
        <h2 className="text-sm font-medium">服务器</h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          当前连着 {apiBase() || "未填写"}。改到另一台服务器后，需要重新登录。
        </p>
      </div>
      <ServerSetup
        submitLabel="保存服务器"
        onSaved={() => {
          if (!authToken()) {
            router.push("/login");
            router.refresh();
          }
        }}
      />
    </section>
  );
}

function SaveButton({ pending, label }: { pending: boolean; label: string }) {
  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-xl bg-zinc-950 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-zinc-800 disabled:opacity-60 dark:bg-zinc-50 dark:text-zinc-950 dark:hover:bg-white"
    >
      {pending ? "请稍候…" : label}
    </button>
  );
}

export function AccountScreen() {
  const router = useRouter();
  const session = useQuery<SessionResponse>("/api/auth/session");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [emailSaved, setEmailSaved] = useState(false);
  const [emailPending, setEmailPending] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSaved, setPasswordSaved] = useState(false);
  const [passwordPending, setPasswordPending] = useState(false);

  useEffect(() => {
    if (session.data && !session.data.email) {
      router.push("/login");
    }
  }, [router, session.data]);

  async function onEmailSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const payload = new FormData(form);
    setEmailPending(true);
    setEmailError(null);
    setEmailSaved(false);
    try {
      await api("/api/auth/email", {
        method: "POST",
        body: JSON.stringify({
          email: payload.get("email"),
          password: payload.get("password"),
        }),
      });
      form.reset();
      await session.reload();
      setEmailSaved(true);
    } catch (caught) {
      setEmailError(errorMessage(caught));
    } finally {
      setEmailPending(false);
    }
  }

  async function onPasswordSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const payload = new FormData(form);
    setPasswordPending(true);
    setPasswordError(null);
    setPasswordSaved(false);
    try {
      await api("/api/auth/password", {
        method: "POST",
        body: JSON.stringify({
          current: payload.get("current"),
          password: payload.get("password"),
          confirm: payload.get("confirm"),
        }),
      });
      form.reset();
      setPasswordSaved(true);
    } catch (caught) {
      setPasswordError(errorMessage(caught));
    } finally {
      setPasswordPending(false);
    }
  }

  if (session.error && !session.data) {
    return <p className="text-sm text-rose-700 dark:text-rose-400">{session.error}</p>;
  }
  if (!session.data?.email) {
    return <p className="text-sm text-zinc-500">加载中…</p>;
  }

  return (
    <AppFrame email={session.data.email} title="账号" active="account">
      <section className="space-y-4">
        <div className="space-y-1">
          <h2 className="text-sm font-medium">邮箱</h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">修改登录邮箱时需要当前密码。</p>
        </div>
        <form onSubmit={(event) => void onEmailSubmit(event)} className="space-y-3">
          <label className="block space-y-2">
            <span className="text-sm">新邮箱</span>
            <input
              key={session.data.email}
              name="email"
              type="email"
              required
              autoComplete="username"
              defaultValue={session.data.email}
              className={fieldClass}
            />
          </label>
          <label className="block space-y-2">
            <span className="text-sm">当前密码</span>
            <input
              name="password"
              type="password"
              required
              autoComplete="current-password"
              className={fieldClass}
            />
          </label>
          {emailError ? <p className="text-sm text-rose-700 dark:text-rose-400">{emailError}</p> : null}
          {emailSaved ? <p className="text-sm text-zinc-500">邮箱已更新。</p> : null}
          <SaveButton pending={emailPending} label="保存邮箱" />
        </form>
      </section>
      <section className="mt-10 space-y-4 border-t border-zinc-200/80 pt-8 dark:border-zinc-800">
        <div className="space-y-1">
          <h2 className="text-sm font-medium">密码</h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">新密码至少 8 位。</p>
        </div>
        <form onSubmit={(event) => void onPasswordSubmit(event)} className="space-y-3">
          <label className="block space-y-2">
            <span className="text-sm">当前密码</span>
            <input
              name="current"
              type="password"
              required
              autoComplete="current-password"
              className={fieldClass}
            />
          </label>
          <label className="block space-y-2">
            <span className="text-sm">新密码</span>
            <input
              name="password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              className={fieldClass}
            />
          </label>
          <label className="block space-y-2">
            <span className="text-sm">确认新密码</span>
            <input
              name="confirm"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              className={fieldClass}
            />
          </label>
          {passwordError ? (
            <p className="text-sm text-rose-700 dark:text-rose-400">{passwordError}</p>
          ) : null}
          {passwordSaved ? <p className="text-sm text-zinc-500">密码已更新。</p> : null}
          <SaveButton pending={passwordPending} label="保存密码" />
        </form>
      </section>
      {isDesktopApp() ? <ServerSection /> : null}
      <RecoverySection />
      <ExportSection />
    </AppFrame>
  );
}
