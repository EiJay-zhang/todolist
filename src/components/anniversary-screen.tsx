"use client";

import { useState, type FormEvent } from "react";
import { AnniversaryRow } from "@/components/anniversary-row";
import { ScrollToHash } from "@/components/scroll-to-hash";
import { useQuery } from "@/components/use-query";
import { api, errorMessage } from "@/lib/client-api";
import type { AnniversaryItem } from "@/lib/anniversaries";

type AnniversaryResponse = { anniversaries: AnniversaryItem[] };

const fieldClass =
  "min-w-0 flex-1 rounded-xl border border-zinc-200 bg-white/90 px-3 py-2 text-sm shadow-sm outline-none transition focus:border-zinc-400 focus:ring-4 focus:ring-zinc-200/80 dark:border-zinc-800 dark:bg-zinc-950 dark:focus:ring-zinc-800";

export function AnniversaryPanel() {
  const anniversaries = useQuery<AnniversaryResponse>("/api/anniversaries");
  const [actionError, setActionError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function change(task: () => Promise<void>) {
    setActionError(null);
    try {
      await task();
      await anniversaries.reload();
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
      api("/api/anniversaries", {
        method: "POST",
        body: JSON.stringify({
          title: payload.get("title"),
          date: payload.get("date"),
        }),
      }),
    );
    setPending(false);
    if (created) {
      form.reset();
    }
  }

  if (anniversaries.error && !anniversaries.data) {
    return <p className="text-sm text-rose-700 dark:text-rose-400">{anniversaries.error}</p>;
  }
  if (!anniversaries.data) {
    return <p className="text-sm text-zinc-500">加载中…</p>;
  }

  return (
    <div>
      <ScrollToHash ready />
      <p className="mb-4 text-sm text-zinc-500">每年循环。已过从记下的那天起算，还有是到下一次周年。</p>
      <form onSubmit={(event) => void onSubmit(event)} className="flex flex-col gap-2 sm:flex-row">
        <label htmlFor="anniversary-title" className="sr-only">
          名称
        </label>
        <input
          id="anniversary-title"
          name="title"
          required
          maxLength={200}
          placeholder="纪念日名称"
          className={fieldClass}
        />
        <label htmlFor="anniversary-date" className="sr-only">
          日期
        </label>
        <input
          id="anniversary-date"
          name="date"
          type="date"
          required
          className="rounded-xl border border-zinc-200 bg-white/90 px-3 py-2 text-sm shadow-sm outline-none transition focus:border-zinc-400 focus:ring-4 focus:ring-zinc-200/80 dark:border-zinc-800 dark:bg-zinc-950 dark:focus:ring-zinc-800"
        />
        <button
          type="submit"
          disabled={pending}
          className="rounded-xl bg-zinc-950 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-zinc-800 disabled:opacity-60 dark:bg-zinc-50 dark:text-zinc-950 dark:hover:bg-white"
        >
          添加
        </button>
      </form>
      {actionError ? (
        <p className="mt-3 text-sm text-rose-700 dark:text-rose-400">{actionError}</p>
      ) : null}
      {anniversaries.data.anniversaries.length === 0 ? (
        <p className="mt-8 text-sm text-zinc-500">还没有纪念日。每年都会再提醒一次。</p>
      ) : (
        <ul className="mt-8 overflow-hidden rounded-2xl border border-zinc-200 bg-white/60 px-4 dark:border-zinc-800 dark:bg-zinc-950/40">
          {anniversaries.data.anniversaries.map((item) => (
            <AnniversaryRow
              key={item.id}
              itemId={item.id}
              title={item.title}
              date={item.date}
              daysPassed={item.daysPassed}
              daysUntil={item.daysUntil}
              onSave={(input) =>
                change(() =>
                  api(`/api/anniversaries/${item.id}`, {
                    method: "PATCH",
                    body: JSON.stringify(input),
                  }),
                )
              }
              onDelete={() =>
                change(() => api(`/api/anniversaries/${item.id}`, { method: "DELETE" }))
              }
            />
          ))}
        </ul>
      )}
    </div>
  );
}
