"use client";

import { useState, type FormEvent } from "react";
import { errorMessage } from "@/lib/client-api";

export function AnniversaryRow({
  itemId,
  title,
  date,
  daysPassed,
  daysUntil,
  onSave,
  onDelete,
}: {
  itemId: string;
  title: string;
  date: string;
  daysPassed: number;
  daysUntil: number;
  onSave: (input: { title: string; date: string }) => Promise<boolean>;
  onDelete: () => Promise<boolean>;
}) {
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  if (editing) {
    async function onSubmit(event: FormEvent<HTMLFormElement>) {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      setPending(true);
      setError(null);
      try {
        const saved = await onSave({
          title: String(form.get("title") ?? ""),
          date: String(form.get("date") ?? ""),
        });
        if (saved) {
          setEditing(false);
        }
      } catch (caught) {
        setError(errorMessage(caught));
      } finally {
        setPending(false);
      }
    }

    return (
      <li id={`item-${itemId}`} className="border-b border-zinc-200 py-4 last:border-b-0 dark:border-zinc-800">
        <form
          onSubmit={(event) => void onSubmit(event)}
          className="flex flex-col gap-2 sm:flex-row sm:items-center"
        >
          <input
            name="title"
            defaultValue={title}
            required
            maxLength={200}
            aria-label="纪念日名称"
            className="min-w-0 flex-1 rounded-xl border border-zinc-200 bg-white/90 px-3 py-2 text-sm shadow-sm outline-none transition focus:border-zinc-400 focus:ring-4 focus:ring-zinc-200/80 dark:border-zinc-800 dark:bg-zinc-950 dark:focus:ring-zinc-800"
          />
          <input
            name="date"
            type="date"
            defaultValue={date}
            required
            aria-label="纪念日日期"
            className="rounded-xl border border-zinc-200 bg-white/90 px-3 py-2 text-sm shadow-sm outline-none transition focus:border-zinc-400 focus:ring-4 focus:ring-zinc-200/80 dark:border-zinc-800 dark:bg-zinc-950 dark:focus:ring-zinc-800"
          />
          <div className="flex gap-3">
            <button type="submit" disabled={pending} className="text-sm">
              保存
            </button>
            <button type="button" onClick={() => setEditing(false)} className="text-sm text-zinc-500">
              取消
            </button>
          </div>
        </form>
        {error ? <p className="mt-2 text-sm text-rose-700 dark:text-rose-400">{error}</p> : null}
      </li>
    );
  }

  return (
    <li id={`item-${itemId}`} className="flex items-center gap-3 border-b border-zinc-200 py-4 last:border-b-0 dark:border-zinc-800">
      <div className="min-w-0 flex-1">
        <button type="button" onClick={() => setEditing(true)} className="truncate text-left text-sm">
          {title}
        </button>
        <p className="text-sm text-zinc-500">{date}</p>
        <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-sm">
          <span>已过 {daysPassed} 天</span>
          <span className="text-zinc-500">{daysUntil === 0 ? "就是今天" : `还有 ${daysUntil} 天`}</span>
        </p>
      </div>
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          if (!window.confirm("删除这个纪念日？")) {
            return;
          }
          setPending(true);
          void onDelete().finally(() => setPending(false));
        }}
        className="text-sm text-zinc-500 hover:text-rose-700 disabled:opacity-60"
      >
        删除
      </button>
    </li>
  );
}
