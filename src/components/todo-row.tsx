"use client";

import { useState, type FormEvent } from "react";
import { errorMessage } from "@/lib/client-api";
import { repeats, urgencies, urgencyTone, type Repeat, type Urgency } from "@/lib/todos";

export function UrgencySelect({
  value,
  onChange,
}: {
  value: Urgency;
  onChange: (urgency: Urgency) => void;
}) {
  return (
    <select
      aria-label="紧急程度"
      value={value}
      onChange={(event) => onChange(event.target.value as Urgency)}
      className={`shrink-0 rounded-full border px-2 py-1 text-xs font-medium shadow-sm outline-none ${urgencyTone[value].badge}`}
    >
      {urgencies.map((item) => (
        <option key={item.id} value={item.id}>
          {item.label}
        </option>
      ))}
    </select>
  );
}

export function RepeatSelect({
  value,
  onChange,
}: {
  value: Repeat;
  onChange: (repeat: Repeat) => void;
}) {
  return (
    <select
      aria-label="重复"
      value={value}
      onChange={(event) => onChange(event.target.value as Repeat)}
      className="shrink-0 rounded-full border border-zinc-300 bg-white px-2 py-1 text-xs text-zinc-600 shadow-sm outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300"
    >
      {repeats.map((item) => (
        <option key={item.id} value={item.id}>
          {item.label}
        </option>
      ))}
    </select>
  );
}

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
