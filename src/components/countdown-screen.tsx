"use client";

import { useState, type FormEvent } from "react";
import { CountdownRow } from "@/components/countdown-row";
import { ScrollToHash } from "@/components/scroll-to-hash";
import { useQuery } from "@/components/use-query";
import { api, errorMessage } from "@/lib/client-api";
import type { CountdownItem } from "@/lib/countdowns";

type CountdownResponse = { countdowns: CountdownItem[] };

const fieldClass =
  "min-w-0 flex-1 rounded-xl border border-zinc-200 bg-white/90 px-3 py-2 text-sm shadow-sm outline-none transition focus:border-zinc-400 focus:ring-4 focus:ring-zinc-200/80 dark:border-zinc-800 dark:bg-zinc-950 dark:focus:ring-zinc-800";

export function CountdownPanel() {
  const countdowns = useQuery<CountdownResponse>("/api/countdowns");
  const [actionError, setActionError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function change(task: () => Promise<void>) {
    setActionError(null);
    try {
      await task();
      await countdowns.reload();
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
      api("/api/countdowns", {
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

  if (countdowns.error && !countdowns.data) {
    return <p className="text-sm text-rose-700 dark:text-rose-400">{countdowns.error}</p>;
  }
  if (!countdowns.data) {
    return <p className="text-sm text-zinc-500">加载中…</p>;
  }

  return (
    <div>
      <ScrollToHash ready />
      <p className="mb-4 text-sm text-zinc-500">只倒数到你选的那一天，过了就不再循环。</p>
      <form onSubmit={(event) => void onSubmit(event)} className="flex flex-col gap-2 sm:flex-row">
        <label htmlFor="countdown-title" className="sr-only">
          名称
        </label>
        <input
          id="countdown-title"
          name="title"
          required
          maxLength={200}
          placeholder="要倒数的事"
          className={fieldClass}
        />
        <label htmlFor="countdown-date" className="sr-only">
          日期
        </label>
        <input
          id="countdown-date"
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
      {countdowns.data.countdowns.length === 0 ? (
        <p className="mt-8 text-sm text-zinc-500">还没有倒计时。</p>
      ) : (
        <ul className="mt-8 overflow-hidden rounded-2xl border border-zinc-200 bg-white/60 px-4 dark:border-zinc-800 dark:bg-zinc-950/40">
          {countdowns.data.countdowns.map((item) => (
            <CountdownRow
              key={item.id}
              itemId={item.id}
              title={item.title}
              date={item.date}
              daysUntil={item.daysUntil}
              onSave={(input) =>
                change(() =>
                  api(`/api/countdowns/${item.id}`, {
                    method: "PATCH",
                    body: JSON.stringify(input),
                  }),
                )
              }
              onDelete={() => change(() => api(`/api/countdowns/${item.id}`, { method: "DELETE" }))}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
