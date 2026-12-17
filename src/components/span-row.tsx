"use client";

import { useState, type FormEvent } from "react";
import { errorMessage } from "@/lib/client-api";

const fieldClass =
  "min-w-0 rounded-xl border border-zinc-200 bg-white/90 px-3 py-2 text-sm shadow-sm outline-none transition focus:border-zinc-400 focus:ring-4 focus:ring-zinc-200/80 dark:border-zinc-800 dark:bg-zinc-950 dark:focus:ring-zinc-800";

export function SpanRow({
  itemId,
  title,
  startDate,
  endDate,
  progress,
  phase,
  label,
  onSave,
  onDelete,
}: {
  itemId: string;
  title: string;
  startDate: string;
  endDate: string;
  progress: number;
  phase: "upcoming" | "ongoing" | "ended";
  label: string;
  onSave: (input: { title: string; startDate: string; endDate: string }) => Promise<boolean>;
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
          startDate: String(form.get("startDate") ?? ""),
          endDate: String(form.get("endDate") ?? ""),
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
        <form onSubmit={(event) => void onSubmit(event)} className="flex flex-col gap-2">
          <input
            name="title"
            defaultValue={title}
            required
            maxLength={200}
            aria-label="跨度名称"
            className={fieldClass}
          />
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <input
              name="startDate"
              type="date"
              defaultValue={startDate}
              required
              aria-label="开始日期"
              className={fieldClass}
            />
            <input
              name="endDate"
              type="date"
              defaultValue={endDate}
              required
              aria-label="结束日期"
              className={fieldClass}
            />
            <div className="flex gap-3">
              <button type="submit" disabled={pending} className="text-sm">
                保存
              </button>
              <button type="button" onClick={() => setEditing(false)} className="text-sm text-zinc-500">
                取消
              </button>
            </div>
          </div>
        </form>
        {error ? <p className="mt-2 text-sm text-rose-700 dark:text-rose-400">{error}</p> : null}
      </li>
    );
  }

  return (
    <li id={`item-${itemId}`} className="border-b border-zinc-200 py-4 last:border-b-0 dark:border-zinc-800">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <button type="button" onClick={() => setEditing(true)} className="truncate text-left text-sm">
            {title}
          </button>
          <div className="mt-2" aria-hidden="true">
            <div className="mb-1 flex justify-between gap-3 text-xs text-zinc-500">
              <span>{startDate}</span>
              <span>{endDate}</span>
            </div>
            <div className="relative h-2 rounded-full bg-zinc-200 dark:bg-zinc-800">
              <div
                className="absolute inset-y-0 left-0 rounded-full bg-zinc-950 dark:bg-zinc-50"
                style={{ width: `${progress}%` }}
              />
              {phase === "ongoing" ? (
                <span
                  className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-zinc-950 shadow-sm dark:border-zinc-900 dark:bg-zinc-50"
                  style={{ left: `${progress}%` }}
                />
              ) : null}
            </div>
          </div>
          <p className="mt-2 text-sm">{label}</p>
        </div>
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            if (!window.confirm("删除这条跨度？")) {
              return;
            }
            setPending(true);
            void onDelete().finally(() => setPending(false));
          }}
          className="text-sm text-zinc-500 hover:text-rose-700 disabled:opacity-60"
        >
          删除
        </button>
      </div>
    </li>
  );
}
