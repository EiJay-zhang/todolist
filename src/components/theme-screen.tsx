"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AppFrame } from "@/components/app-frame";
import { useQuery } from "@/components/use-query";
import {
  normalizeHex,
  paletteFromColor,
  readTheme,
  saveTheme,
  themePresets,
  type SavedTheme,
} from "@/lib/theme";

type SessionResponse = { email: string | null };

export function ThemeScreen() {
  const router = useRouter();
  const session = useQuery<SessionResponse>("/api/auth/session");
  const [activeId, setActiveId] = useState("paper");
  const [custom, setCustom] = useState("#6f8fbf");
  const [customError, setCustomError] = useState<string | null>(null);

  useEffect(() => {
    const saved = readTheme();
    if (!saved) {
      return;
    }
    setActiveId(saved.id);
    if (saved.id === "custom") {
      setCustom(saved.color);
    }
  }, []);

  useEffect(() => {
    if (session.data && !session.data.email) {
      router.push("/login");
    }
  }, [router, session.data]);

  function choose(theme: SavedTheme) {
    saveTheme(theme);
    setActiveId(theme.id);
    setCustomError(null);
    if (theme.id === "custom") {
      setCustom(theme.color);
    }
  }

  function chooseCustom(value: string) {
    setCustom(value);
    const hex = normalizeHex(value);
    if (!hex) {
      setCustomError("请输入 # 开头的 6 位颜色");
      return;
    }
    const vars = paletteFromColor(hex);
    if (!vars) {
      setCustomError("请输入 # 开头的 6 位颜色");
      return;
    }
    choose({ id: "custom", color: hex, vars });
  }

  if (session.error && !session.data) {
    return <p className="text-sm text-rose-700 dark:text-rose-400">{session.error}</p>;
  }
  if (!session.data?.email) {
    return <p className="text-sm text-zinc-500">加载中…</p>;
  }

  return (
    <AppFrame email={session.data.email} title="主题" active="theme">
      <section className="space-y-4">
        <div className="space-y-1">
          <h2 className="text-sm font-medium">预设</h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">点一下就换整站的颜色。选择记在账号里，这台浏览器也留一份。</p>
        </div>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {themePresets.map((preset) => {
            const selected = activeId === preset.id;
            return (
              <li key={preset.id}>
                <button
                  type="button"
                  aria-pressed={selected}
                  onClick={() => choose(preset)}
                  className={`w-full rounded-2xl border p-2 text-left transition ${
                    selected
                      ? "border-zinc-950 bg-zinc-50 shadow-sm dark:border-zinc-50 dark:bg-zinc-900"
                      : "border-zinc-200 bg-white/70 hover:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-950/40"
                  }`}
                >
                  <span className="flex h-12 overflow-hidden rounded-xl">
                    <span className="flex-1" style={{ background: preset.vars["--page"] }} />
                    <span className="flex-1" style={{ background: preset.vars["--zinc-200"] }} />
                    <span className="flex-1" style={{ background: preset.vars["--zinc-950"] }} />
                  </span>
                  <span className="mt-2 flex items-center justify-between px-1 text-sm">
                    <span>{preset.name}</span>
                    <span
                      className="size-3 rounded-full border border-black/10"
                      style={{ background: preset.color }}
                    />
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>
      <section className="mt-10 space-y-4 border-t border-zinc-200/80 pt-8 dark:border-zinc-800">
        <div className="space-y-1">
          <h2 className="text-sm font-medium">自定义</h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">选一个喜欢的颜色，页面会按它铺开。</p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <label className="flex items-center gap-3 text-sm">
            <span>颜色</span>
            <input
              type="color"
              value={normalizeHex(custom) ?? "#6f8fbf"}
              aria-label="自定义主题颜色"
              onChange={(event) => chooseCustom(event.target.value)}
              className="size-11 cursor-pointer rounded-xl border border-zinc-200 bg-white p-1 dark:border-zinc-800"
            />
          </label>
          <label className="flex min-w-0 flex-1 items-center gap-3 text-sm">
            <span>色值</span>
            <input
              value={custom}
              spellCheck={false}
              maxLength={7}
              aria-label="主题色值"
              onChange={(event) => chooseCustom(event.target.value)}
              className="min-w-0 flex-1 rounded-xl border border-zinc-200 bg-white/90 px-3 py-2 font-mono text-sm shadow-sm outline-none focus:border-zinc-400 focus:ring-4 focus:ring-zinc-200/80 dark:border-zinc-800 dark:bg-zinc-950"
            />
          </label>
        </div>
        {customError ? <p className="text-sm text-rose-700 dark:text-rose-400">{customError}</p> : null}
        {activeId === "custom" ? <p className="text-sm text-zinc-500">正在使用自定义颜色。</p> : null}
      </section>
    </AppFrame>
  );
}
