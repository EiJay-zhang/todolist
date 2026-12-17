"use client";

import { useState, type FormEvent } from "react";
import { SpanRow } from "@/components/span-row";
import { ScrollToHash } from "@/components/scroll-to-hash";
import { useQuery } from "@/components/use-query";
import { api, errorMessage } from "@/lib/client-api";
import type { SpanItem } from "@/lib/spans";

type SpanResponse = { spans: SpanItem[] };

const fieldClass =
  "min-w-0 flex-1 rounded-xl border border-zinc-200 bg-white/90 px-3 py-2 text-sm shadow-sm outline-none transition focus:border-zinc-400 focus:ring-4 focus:ring-zinc-200/80 dark:border-zinc-800 dark:bg-zinc-950 dark:focus:ring-zinc-800";

export function SpanPanel() {
  const spans = useQuery<SpanResponse>("/api/spans");
  const [actionError, setActionError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function change(task: () => Promise<void>) {
    setActionError(null);
    try {
      await task();
      await spans.reload();
      return true;
    } catch (caught) {
      setActionError(errorMessage(caught));
      return false;
    }
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const payload = new FormData(form);
    setPending(true);
    const created = await change(() =>
      api("/api/spans", {
        method: "POST",
        body: JSON.stringify({
          title: payload.get("title"),
          startDate: payload.get("startDate"),
          endDate: payload.get("endDate"),
        }),
      }),
    );
    setPending(false);
    if (created) {
      form.reset();
    }
  }

  if (spans.error && !spans.data) {
    return <p className="text-sm text-rose-700 dark:text-rose-400">{spans.error}</p>;
  }
  if (!spans.data) {
    return <p className="text-sm text-zinc-500">加载中…</p>;
  }

  return (
    <div>
      <ScrollToHash ready />
      <p className="mb-4 text-sm text-zinc-500">从开始到结束画一条线，看这段时间过了多少、还剩多少。</p>
      <form onSubmit={(event) => void onSubmit(event)} className="flex flex-col gap-2">
        <label htmlFor="span-title" className="sr-only">
          名称
        </label>
        <input
          id="span-title"
          name="title"
          required
          maxLength={200}
          placeholder="这段时间叫什么"
          className={fieldClass}
        />
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <label htmlFor="span-start" className="flex min-w-0 flex-1 flex-col gap-1 text-xs text-zinc-500">
            开始
            <input
              id="span-start"
              name="startDate"
              type="date"
              required
              className="rounded-xl border border-zinc-200 bg-white/90 px-3 py-2 text-sm text-zinc-950 shadow-sm outline-none transition focus:border-zinc-400 focus:ring-4 focus:ring-zinc-200/80 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-50 dark:focus:ring-zinc-800"
            />
          </label>
          <label htmlFor="span-end" className="flex min-w-0 flex-1 flex-col gap-1 text-xs text-zinc-500">
            结束
            <input
              id="span-end"
              name="endDate"
              type="date"
              required
              className="rounded-xl border border-zinc-200 bg-white/90 px-3 py-2 text-sm text-zinc-950 shadow-sm outline-none transition focus:border-zinc-400 focus:ring-4 focus:ring-zinc-200/80 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-50 dark:focus:ring-zinc-800"
            />
          </label>
          <button
            type="submit"
            disabled={pending}
            className="rounded-xl bg-zinc-950 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-zinc-800 disabled:opacity-60 dark:bg-zinc-50 dark:text-zinc-950 dark:hover:bg-white"
          >
            添加
          </button>
        </div>
      </form>
      {actionError ? <p className="mt-3 text-sm text-rose-700 dark:text-rose-400">{actionError}</p> : null}
      {spans.data.spans.length === 0 ? (
        <p className="mt-8 text-sm text-zinc-500">还没有时间跨度。</p>
      ) : (
        <ul className="mt-8 overflow-hidden rounded-2xl border border-zinc-200 bg-white/60 px-4 dark:border-zinc-800 dark:bg-zinc-950/40">
          {spans.data.spans.map((item) => (
            <SpanRow
              key={item.id}
              itemId={item.id}
              title={item.title}
              startDate={item.startDate}
              endDate={item.endDate}
              progress={item.progress}
              phase={item.phase}
              label={item.label}
              onSave={(input) =>
                change(() =>
                  api(`/api/spans/${item.id}`, {
                    method: "PATCH",
                    body: JSON.stringify(input),
                  }),
                )
              }
              onDelete={() => change(() => api(`/api/spans/${item.id}`, { method: "DELETE" }))}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
