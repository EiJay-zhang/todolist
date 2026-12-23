"use client";

import { useState, type FormEvent } from "react";
import { errorMessage } from "@/lib/client-api";
import { apiBase, clearAuthToken, probeApiBase, setApiBase } from "@/lib/runtime";

const fieldClass =
  "w-full rounded-xl border border-zinc-200 bg-white/90 px-3 py-2 text-sm shadow-sm outline-none transition focus:border-zinc-400 focus:ring-4 focus:ring-zinc-200/80 dark:border-zinc-800 dark:bg-zinc-950 dark:focus:ring-zinc-800";

export function ServerSetup({
  onSaved,
  submitLabel = "连接",
}: {
  onSaved?: (base: string) => void;
  submitLabel?: string;
}) {
  const [value, setValue] = useState(apiBase());
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      const next = await probeApiBase(value);
      if (next !== apiBase()) {
        clearAuthToken();
      }
      setApiBase(next);
      onSaved?.(next);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={(event) => void onSubmit(event)} className="space-y-4">
      <div className="space-y-2">
        <label htmlFor="server-url" className="text-sm font-medium">
          服务器地址
        </label>
        <input
          id="server-url"
          name="server-url"
          type="url"
          required
          placeholder="https://你的域名 或 http://服务器IP:3000"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          className={fieldClass}
        />
        <p className="text-sm leading-6 text-zinc-600 dark:text-zinc-400">
          填你平时打开网站的地址。桌面端会连到这台服务器上的同一份数据。
        </p>
      </div>
      {error ? <p className="text-sm text-rose-700 dark:text-rose-400">{error}</p> : null}
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-xl bg-zinc-950 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-zinc-800 disabled:opacity-60 dark:bg-zinc-50 dark:text-zinc-950 dark:hover:bg-white"
      >
        {pending ? "正在连接…" : submitLabel}
      </button>
    </form>
  );
}

export function ServerSetupScreen({ onSaved }: { onSaved?: (base: string) => void }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-4 py-12">
      <main className="w-full max-w-md space-y-8 rounded-[28px] border border-zinc-200/80 bg-zinc-50/90 px-6 py-9 shadow-[0_24px_70px_-36px_rgba(72,42,16,0.55)] backdrop-blur-md sm:px-8 dark:border-white/10 dark:bg-zinc-900/80">
        <div className="space-y-3">
          <p className="text-xs font-medium tracking-[0.22em] text-zinc-500">私人记事</p>
          <h1 className="text-4xl font-semibold tracking-tight">ToDoList</h1>
          <p className="text-sm leading-6 text-zinc-600 dark:text-zinc-400">先填写服务器地址，再登录。</p>
        </div>
        <ServerSetup onSaved={onSaved} />
      </main>
    </div>
  );
}
