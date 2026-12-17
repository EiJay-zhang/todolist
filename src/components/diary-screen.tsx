"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AppFrame } from "@/components/app-frame";
import { DiaryRow, MoodPicker } from "@/components/diary-row";
import { ScrollToHash } from "@/components/scroll-to-hash";
import { useQuery } from "@/components/use-query";
import { api, errorMessage } from "@/lib/client-api";
import { formatLocalDate } from "@/lib/dates";
import type { DiaryItem } from "@/lib/diaries";
import type { MoodId } from "@/lib/moods";

type SessionResponse = { email: string | null };
type DiaryResponse = { diaries: DiaryItem[] };

const fieldClass =
  "w-full rounded-xl border border-zinc-200 bg-white/90 px-3 py-2 text-sm shadow-sm outline-none transition focus:border-zinc-400 focus:ring-4 focus:ring-zinc-200/80 dark:border-zinc-800 dark:bg-zinc-950 dark:focus:ring-zinc-800";

const dateClass =
  "rounded-xl border border-zinc-200 bg-white/90 px-3 py-2 text-sm text-zinc-950 shadow-sm outline-none transition focus:border-zinc-400 focus:ring-4 focus:ring-zinc-200/80 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-50 dark:focus:ring-zinc-800";

function readDate(value: string | null) {
  return value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : formatLocalDate(new Date());
}

function readMonth(month: string | null, date: string | null) {
  if (month && /^\d{4}-\d{2}$/.test(month)) {
    return month;
  }
  if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return date.slice(0, 7);
  }
  return formatLocalDate(new Date()).slice(0, 7);
}

function shiftMonthValue(month: string, delta: number) {
  const [year, monthNumber] = month.split("-").map(Number);
  const next = new Date(year, monthNumber - 1 + delta, 1);
  return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}`;
}

export function DiaryScreen() {
  const router = useRouter();
  const params = useSearchParams();
  const month = readMonth(params.get("month"), params.get("date"));
  const session = useQuery<SessionResponse>("/api/auth/session");
  const diaries = useQuery<DiaryResponse>("/api/diaries");
  const [draftMood, setDraftMood] = useState<MoodId | "">("");
  const [draftDate, setDraftDate] = useState(() => readDate(params.get("date")));
  const [draftBody, setDraftBody] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (session.data && !session.data.email) {
      router.push("/login");
    }
  }, [router, session.data]);

  async function change(task: () => Promise<void>) {
    setActionError(null);
    try {
      await task();
      await diaries.reload();
      return true;
    } catch (caught) {
      setActionError(errorMessage(caught));
      return false;
    }
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draftMood) {
      setActionError("请选择心情");
      return;
    }
    setPending(true);
    const created = await change(() =>
      api("/api/diaries", {
        method: "POST",
        body: JSON.stringify({
          mood: draftMood,
          date: draftDate,
          body: draftBody,
        }),
      }),
    );
    setPending(false);
    if (created) {
      setDraftMood("");
      setDraftDate(formatLocalDate(new Date()));
      setDraftBody("");
    }
  }

  const loadError =
    (session.error && !session.data && session.error) ||
    (diaries.error && !diaries.data && diaries.error) ||
    null;
  if (loadError) {
    return <p className="text-sm text-rose-700 dark:text-rose-400">{loadError}</p>;
  }
  if (!session.data?.email || !diaries.data) {
    return <p className="text-sm text-zinc-500">加载中…</p>;
  }

  const visible = diaries.data.diaries.filter((item) => item.date.startsWith(month));
  const [yearLabel, monthLabel] = month.split("-");

  return (
    <AppFrame email={session.data.email} title="日记" active="diary">
      <ScrollToHash ready />
      <p className="mb-4 text-sm text-zinc-500">写下一篇日记，并选上当时的心情。同一天可以写多篇。</p>
      <form onSubmit={(event) => void onSubmit(event)} className="flex flex-col gap-3">
        <MoodPicker value={draftMood} onChange={setDraftMood} />
        <label className="flex flex-col gap-1 text-xs text-zinc-500">
          日期
          <input
            type="date"
            required
            value={draftDate}
            onChange={(event) => setDraftDate(event.target.value)}
            className={dateClass}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs text-zinc-500">
          正文
          <textarea
            value={draftBody}
            maxLength={8000}
            rows={6}
            placeholder="今天发生了什么"
            onChange={(event) => setDraftBody(event.target.value)}
            className={fieldClass}
          />
        </label>
        <div>
          <button
            type="submit"
            disabled={pending}
            className="rounded-xl bg-zinc-950 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-zinc-800 disabled:opacity-60 dark:bg-zinc-50 dark:text-zinc-950 dark:hover:bg-white"
          >
            写下
          </button>
        </div>
      </form>
      {actionError ? <p className="mt-3 text-sm text-rose-700 dark:text-rose-400">{actionError}</p> : null}
      <div className="mt-8 flex items-center justify-between">
        <h2 className="text-sm font-medium">
          {yearLabel}年{Number(monthLabel)}月
        </h2>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => router.replace(`/diary?month=${shiftMonthValue(month, -1)}`, { scroll: false })}
            className="rounded-full border border-zinc-200 bg-white/80 px-3 py-1 text-sm text-zinc-700 shadow-sm transition hover:bg-white dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
          >
            上个月
          </button>
          <button
            type="button"
            onClick={() => router.replace(`/diary?month=${shiftMonthValue(month, 1)}`, { scroll: false })}
            className="rounded-full border border-zinc-200 bg-white/80 px-3 py-1 text-sm text-zinc-700 shadow-sm transition hover:bg-white dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
          >
            下个月
          </button>
        </div>
      </div>
      {visible.length === 0 ? (
        <p className="mt-4 text-sm text-zinc-500">{diaries.data.diaries.length === 0 ? "还没有日记。" : "这个月还没写。"}</p>
      ) : (
        <ul className="mt-4 overflow-hidden rounded-2xl border border-zinc-200 bg-white/60 px-4 dark:border-zinc-800 dark:bg-zinc-950/40">
          {visible.map((item) => (
            <DiaryRow
              key={item.id}
              itemId={item.id}
              mood={item.mood}
              date={item.date}
              body={item.body}
              onSave={(input) =>
                change(() =>
                  api(`/api/diaries/${item.id}`, {
                    method: "PATCH",
                    body: JSON.stringify(input),
                  }),
                )
              }
              onDelete={() => change(() => api(`/api/diaries/${item.id}`, { method: "DELETE" }))}
            />
          ))}
        </ul>
      )}
    </AppFrame>
  );
}
