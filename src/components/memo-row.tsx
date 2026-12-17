"use client";

import { useState, type FormEvent } from "react";
import { errorMessage } from "@/lib/client-api";

const fieldClass =
  "w-full rounded-xl border border-zinc-200 bg-white/90 px-3 py-2 text-sm shadow-sm outline-none transition focus:border-zinc-400 focus:ring-4 focus:ring-zinc-200/80 dark:border-zinc-800 dark:bg-zinc-950 dark:focus:ring-zinc-800";

function formatUpdated(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function MemoRow({
  itemId,
  title,
  body,
  updatedAt,
  onSave,
  onDelete,
}: {
  itemId: string;
  title: string;
  body: string;
  updatedAt: string;
  onSave: (input: { title: string; body: string }) => Promise<boolean>;
  onDelete: () => Promise<boolean>;
}) {
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const updated = formatUpdated(updatedAt);

  if (editing) {
    async function onSubmit(event: FormEvent<HTMLFormElement>) {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      setPending(true);
      setError(null);
      try {
        const saved = await onSave({
          title: String(form.get("title") ?? ""),
          body: String(form.get("body") ?? ""),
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
            aria-label="备忘录标题"
            className={fieldClass}
          />
          <textarea
            name="body"
            defaultValue={body}
            maxLength={8000}
            rows={6}
            aria-label="备忘录内容"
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
        </form>
        {error ? <p className="mt-2 text-sm text-rose-700 dark:text-rose-400">{error}</p> : null}
      </li>
    );
  }

  return (
    <li id={`item-${itemId}`} className="border-b border-zinc-200 py-4 last:border-b-0 dark:border-zinc-800">
      <div className="flex items-start gap-3">
        <button type="button" onClick={() => setEditing(true)} className="min-w-0 flex-1 text-left">
          <span className="block truncate text-sm">{title}</span>
          {body ? (
            <span className="mt-1 block whitespace-pre-wrap text-sm text-zinc-600 dark:text-zinc-400">
              {body}
            </span>
          ) : null}
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            if (!window.confirm("删除这条备忘录？")) {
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
      {updated ? <p className="mt-1 text-xs text-zinc-500">{updated}</p> : null}
    </li>
  );
}
