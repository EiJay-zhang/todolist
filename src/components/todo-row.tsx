"use client";

import { useState, type FormEvent } from "react";
import { errorMessage } from "@/lib/client-api";

export function TodoTitle({
  title,
  done,
  onSave,
}: {
  title: string;
  done: boolean;
  onSave: (title: string) => Promise<boolean>;
}) {
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  if (!editing) {
    return (
      <button
        type="button"
        onClick={() => setEditing(true)}
        className={`w-full truncate text-left text-sm ${
          done ? "text-zinc-400 line-through" : "text-zinc-950 dark:text-zinc-50"
        }`}
      >
        {title}
      </button>
    );
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextTitle = String(new FormData(event.currentTarget).get("title") ?? "");
    setPending(true);
    setError(null);
    try {
      const saved = await onSave(nextTitle);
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
    <form onSubmit={(event) => void onSubmit(event)} className="flex min-w-0 flex-1 flex-col gap-1">
      <div className="flex min-w-0 gap-2">
        <input
          name="title"
          defaultValue={title}
          required
          maxLength={200}
          autoFocus
          aria-label="待办标题"
          className="min-w-0 flex-1 rounded-xl border border-zinc-200 bg-white/90 px-2 py-1 text-sm shadow-sm outline-none transition focus:border-zinc-400 focus:ring-4 focus:ring-zinc-200/80 dark:border-zinc-800 dark:bg-zinc-950 dark:focus:ring-zinc-800"
        />
        <button type="submit" disabled={pending} className="text-sm text-zinc-950 dark:text-zinc-50">
          保存
        </button>
        <button
          type="button"
          onClick={() => setEditing(false)}
          className="text-sm text-zinc-500"
        >
          取消
        </button>
      </div>
      {error ? <p className="text-sm text-rose-700 dark:text-rose-400">{error}</p> : null}
    </form>
  );
}

export function DeleteTodoButton({ onDelete }: { onDelete: () => Promise<boolean> }) {
  const [pending, setPending] = useState(false);

  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        if (!window.confirm("删除这条待办？")) {
          return;
        }
        setPending(true);
        void onDelete().finally(() => setPending(false));
      }}
      className="text-sm text-zinc-500 hover:text-rose-700 disabled:opacity-60"
    >
      删除
    </button>
  );
}
