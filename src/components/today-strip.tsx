"use client";

import Link from "next/link";
import { useQuery } from "@/components/use-query";
import { formatLocalDate, occursOn } from "@/lib/dates";
import { formatYuan, type LedgerEntry } from "@/lib/ledger";
import { moodLabel } from "@/lib/moods";
import type { AnniversaryItem } from "@/lib/anniversaries";
import type { CountdownItem } from "@/lib/countdowns";
import type { DiaryItem } from "@/lib/diaries";

type AnniversaryResponse = { anniversaries: AnniversaryItem[] };
type CountdownResponse = { countdowns: CountdownItem[] };
type DiaryResponse = { diaries: DiaryItem[] };
type LedgerResponse = { entries: LedgerEntry[] };

export function TodayStrip() {
  const today = formatLocalDate(new Date());
  const anniversaries = useQuery<AnniversaryResponse>("/api/anniversaries");
  const countdowns = useQuery<CountdownResponse>("/api/countdowns");
  const diaries = useQuery<DiaryResponse>("/api/diaries");
  const ledger = useQuery<LedgerResponse>(`/api/ledger?month=${today.slice(0, 7)}`);

  const todayAnniversaries = (anniversaries.data?.anniversaries ?? []).filter((item) => occursOn(item.date, today));
  const todayCountdowns = (countdowns.data?.countdowns ?? []).filter((item) => item.date === today);
  const todayDiaries = (diaries.data?.diaries ?? []).filter((item) => item.date === today);
  const todayEntries = (ledger.data?.entries ?? []).filter((item) => item.date === today);
  const income = todayEntries.filter((item) => item.kind === "income").reduce((sum, item) => sum + item.amount, 0);
  const expense = todayEntries.filter((item) => item.kind === "expense").reduce((sum, item) => sum + item.amount, 0);

  return (
    <section aria-label="今天" className="mb-8 space-y-2 text-sm">
      <h2 className="text-sm font-medium text-zinc-500">今天</h2>
      {todayAnniversaries.map((item) => (
        <p key={item.id}>
          <Link href={`/days#item-${item.id}`} className="hover:text-zinc-950 dark:hover:text-zinc-50">
            纪念日 · {item.title}
          </Link>
        </p>
      ))}
      {todayCountdowns.map((item) => (
        <p key={item.id}>
          <Link href={`/days?section=countdown#item-${item.id}`} className="hover:text-zinc-950 dark:hover:text-zinc-50">
            倒计时 · {item.title}
          </Link>
        </p>
      ))}
      {todayDiaries.length === 0 ? (
        <p>
          <Link href={`/diary?date=${today}`} className="text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-50">
            今天还没写日记
          </Link>
        </p>
      ) : (
        todayDiaries.map((item) => (
          <p key={item.id}>
            <Link href={`/diary?date=${item.date}#item-${item.id}`} className="hover:text-zinc-950 dark:hover:text-zinc-50">
              日记 · {moodLabel(item.mood)}
              {item.body ? ` · ${item.body.replace(/\s+/g, " ").slice(0, 36)}` : ""}
            </Link>
          </p>
        ))
      )}
      <p>
        <Link
          href={todayEntries[0] ? `/ledger#item-${todayEntries[0].id}` : "/ledger"}
          className="text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-50"
        >
          今日收入 {formatYuan(income)} · 支出 {formatYuan(expense)}
        </Link>
      </p>
    </section>
  );
}
