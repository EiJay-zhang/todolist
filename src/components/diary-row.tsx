"use client";

import { useState, type FormEvent } from "react";
import { errorMessage } from "@/lib/client-api";
import { formatDayLabel } from "@/lib/dates";
import { moodLabel, moods, type MoodId } from "@/lib/moods";

const fieldClass =
  "w-full rounded-xl border border-zinc-200 bg-white/90 px-3 py-2 text-sm shadow-sm outline-none transition focus:border-zinc-400 focus:ring-4 focus:ring-zinc-200/80 dark:border-zinc-800 dark:bg-zinc-950 dark:focus:ring-zinc-800";

const dateClass =
  "rounded-xl border border-zinc-200 bg-white/90 px-3 py-2 text-sm text-zinc-950 shadow-sm outline-none transition focus:border-zinc-400 focus:ring-4 focus:ring-zinc-200/80 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-50 dark:focus:ring-zinc-800";

export function MoodPicker({
  value,
  onChange,
}: {
  value: MoodId | "";
  onChange: (mood: MoodId) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1" role="group" aria-label="心情">
      {moods.map((item) => {
        const current = value === item.id;
        return (
          <button
            key={item.id}
            type="button"
            aria-pressed={current}
            onClick={() => onChange(item.id)}
            className={`rounded-full px-3 py-1.5 text-sm transition ${
              current
                ? "bg-zinc-950 font-medium text-white dark:bg-zinc-50 dark:text-zinc-950"
                : "bg-zinc-100 text-zinc-600 hover:text-zinc-950 dark:bg-zinc-950/60 dark:text-zinc-400 dark:hover:text-zinc-50"
            }`}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}

export function DiaryRow({
  itemId,
  mood,
  date,
  body,
  onSave,
  onDelete,
}: {
  itemId: string;
  mood: MoodId;
  date: string;
  body: string;
  onSave: (input: { mood: MoodId; date: string; body: string }) => Promise<boolean>;
  onDelete: () => Promise<boolean>;
}) {
  const [editing, setEditing] = useState(false);
  const [draftMood, setDraftMood] = useState<MoodId>(mood);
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
          mood: draftMood,
          date: String(form.get("date") ?? ""),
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
          <MoodPicker value={draftMood} onChange={setDraftMood} />
          <input name="date" type="date" required defaultValue={date} aria-label="日期" className={dateClass} />
          <textarea
            name="body"
            defaultValue={body}
            maxLength={8000}
            rows={6}
            aria-label="日记"
            placeholder="今天发生了什么"
            className={fieldClass}
          />
          <div className="flex gap-3">
            <button type="submit" disabled={pending} className="text-sm">
              保存
            </button>
            <button
              type="button"
              onClick={() => {
                setDraftMood(mood);
                setEditing(false);
                setError(null);
              }}
              className="text-sm text-zinc-500"
            >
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
          <span className="text-sm font-medium">{moodLabel(mood)}</span>
          <span className="mt-1 block text-xs text-zinc-500">{formatDayLabel(date)}</span>
          {body ? (
            <span className="mt-2 block whitespace-pre-wrap text-sm text-zinc-600 dark:text-zinc-400">{body}</span>
          ) : null}
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            if (!window.confirm("删除这篇日记？")) {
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
