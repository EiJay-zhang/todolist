"use client";

import { useState } from "react";
import { formatYuan, kindLabel, type LedgerEntry, type LedgerKind } from "@/lib/ledger";

const DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const PIE_COLORS = ["#3d6b8c", "#c46b4a", "#5d8a62", "#c4a15a", "#7a6294", "#4f8a86", "#b45d6a", "#8a7348"];
const PIE_LIMIT = 8;

function daysInMonth(month: string) {
  const [year, index] = month.split("-").map(Number);
  if (index === 2 && year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)) {
    return 29;
  }
  return DAYS[index - 1] ?? 31;
}

function categoryTotals(entries: LedgerEntry[], kind: LedgerKind) {
  const amounts = new Map<string, number>();
  for (const entry of entries) {
    if (entry.kind !== kind) {
      continue;
    }
    amounts.set(entry.category, (amounts.get(entry.category) ?? 0) + entry.amount);
  }
  return [...amounts.entries()].sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0], "zh"));
}

function dailyTotals(entries: LedgerEntry[], month: string, kind: LedgerKind) {
  const count = daysInMonth(month);
  const amounts = Array.from({ length: count }, () => 0);
  for (const entry of entries) {
    if (entry.kind !== kind || !entry.date.startsWith(`${month}-`)) {
      continue;
    }
    const day = Number(entry.date.slice(8, 10));
    if (day >= 1 && day <= count) {
      amounts[day - 1] += entry.amount;
    }
  }
  return amounts;
}

function monthTotals(entries: LedgerEntry[], kind: LedgerKind) {
  const amounts = new Map<string, number>();
  for (const entry of entries) {
    if (entry.kind !== kind) {
      continue;
    }
    const key = entry.date.slice(0, 7);
    amounts.set(key, (amounts.get(key) ?? 0) + entry.amount);
  }
  return [...amounts.entries()].sort((left, right) => left[0].localeCompare(right[0]));
}

function pieParts(categories: [string, number][]) {
  const visible =
    categories.length <= PIE_LIMIT
      ? categories
      : ([
          ...categories.slice(0, PIE_LIMIT - 1),
          ["其余", categories.slice(PIE_LIMIT - 1).reduce((sum, [, amount]) => sum + amount, 0)],
        ] as [string, number][]);
  const total = visible.reduce((sum, [, amount]) => sum + amount, 0);
  let cursor = 0;
  return visible.map(([category, amount], index) => {
    const share = total === 0 ? 0 : amount / total;
    const start = cursor;
    cursor += share;
    return { category, amount, share, start, end: cursor, color: PIE_COLORS[index % PIE_COLORS.length] };
  });
}

function percentLabel(share: number) {
  const value = Math.round(share * 1000) / 10;
  return Number.isInteger(value) ? `${value}%` : `${value.toFixed(1)}%`;
}

function slicePath(start: number, end: number) {
  const sweep = end - start;
  if (sweep <= 0 || sweep >= 0.999) {
    return "";
  }
  const radius = 46;
  const startAngle = start * Math.PI * 2 - Math.PI / 2;
  const endAngle = end * Math.PI * 2 - Math.PI / 2;
  const x0 = 50 + radius * Math.cos(startAngle);
  const y0 = 50 + radius * Math.sin(startAngle);
  const x1 = 50 + radius * Math.cos(endAngle);
  const y1 = 50 + radius * Math.sin(endAngle);
  const large = sweep > 0.5 ? 1 : 0;
  return `M 50 50 L ${x0} ${y0} A ${radius} ${radius} 0 ${large} 1 ${x1} ${y1} Z`;
}

function barHeight(amount: number, peak: number) {
  if (amount <= 0 || peak <= 0) {
    return "2px";
  }
  return `${Math.max(8, Math.round((amount / peak) * 100))}%`;
}

export function LedgerCharts({ entries, month }: { entries: LedgerEntry[]; month: string | "all" }) {
  const hasExpense = entries.some((entry) => entry.kind === "expense");
  const hasIncome = entries.some((entry) => entry.kind === "income");
  const [picked, setPicked] = useState<LedgerKind>(hasExpense || !hasIncome ? "expense" : "income");
  const kind: LedgerKind = picked === "income" && hasIncome ? "income" : hasExpense ? "expense" : picked;
  const categories = categoryTotals(entries, kind);
  if (categories.length === 0) {
    return null;
  }
  const label = kindLabel(kind);

  return (
    <section
      className="mb-5 space-y-4 rounded-2xl border border-zinc-200 bg-white/60 px-4 py-4 dark:border-zinc-800 dark:bg-zinc-950/40"
      aria-label="账单图表"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-medium">{label}构成</h2>
        {hasExpense && hasIncome ? (
          <div className="flex gap-1 rounded-full bg-zinc-100 p-1 dark:bg-zinc-950/60" role="group" aria-label="图表收支">
            {(["expense", "income"] as const).map((item) => (
              <button
                key={item}
                type="button"
                aria-pressed={kind === item}
                onClick={() => setPicked(item)}
                className={`rounded-full px-3 py-1 text-xs transition ${
                  kind === item
                    ? "bg-white font-medium text-zinc-950 shadow-sm dark:bg-zinc-50 dark:text-zinc-950"
                    : "text-zinc-600 dark:text-zinc-400"
                }`}
              >
                {kindLabel(item)}
              </button>
            ))}
          </div>
        ) : null}
      </div>
      <CategoryPie categories={categories} label={label} />
      {month === "all" ? <MonthBars entries={entries} kind={kind} label={label} /> : <DayBars entries={entries} month={month} kind={kind} label={label} />}
    </section>
  );
}

function CategoryPie({ categories, label }: { categories: [string, number][]; label: string }) {
  const parts = pieParts(categories);
  const summary = parts.map((part) => `${part.category} ${percentLabel(part.share)} ${formatYuan(part.amount)}`).join("，");
  return (
    <div className="flex items-center gap-4 sm:gap-6">
      <svg className="size-32 shrink-0" viewBox="0 0 100 100" role="img" aria-label={`${label}饼图：${summary}`}>
        {parts.length === 1 ? (
          <circle cx="50" cy="50" r="46" fill={parts[0].color}>
            <title>{`${parts[0].category} ${percentLabel(parts[0].share)} ${formatYuan(parts[0].amount)}`}</title>
          </circle>
        ) : (
          parts.map((part, index) => {
            const d = slicePath(part.start, part.end);
            const title = `${part.category} ${percentLabel(part.share)} ${formatYuan(part.amount)}`;
            if (!d) {
              return part.share >= 0.999 ? (
                <circle key={`${part.category}-${index}`} cx="50" cy="50" r="46" fill={part.color}>
                  <title>{title}</title>
                </circle>
              ) : null;
            }
            return (
              <path
                key={`${part.category}-${index}`}
                d={d}
                fill={part.color}
                className="stroke-zinc-50 dark:stroke-zinc-900"
                strokeWidth="1.5"
              >
                <title>{title}</title>
              </path>
            );
          })
        )}
      </svg>
      <ul className="min-w-0 flex-1 space-y-1.5">
        {parts.map((part, index) => (
          <li key={`${part.category}-${index}`} className="flex items-center gap-2 text-sm">
            <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: part.color }} />
            <span className="truncate">{part.category}</span>
            <span className="ml-auto shrink-0 tabular-nums text-zinc-500">
              {percentLabel(part.share)} · {formatYuan(part.amount)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function DayBars({
  entries,
  month,
  kind,
  label,
}: {
  entries: LedgerEntry[];
  month: string;
  kind: LedgerKind;
  label: string;
}) {
  const amounts = dailyTotals(entries, month, kind);
  const peak = Math.max(0, ...amounts);
  return (
    <div>
      <h2 className="mb-2 text-sm font-medium">每日{label}</h2>
      <div role="img" aria-label={`每日${label}`}>
        <div className="flex h-24 items-end gap-1">
          {amounts.map((amount, index) => (
            <div
              key={index}
              className="flex h-full flex-1 items-end rounded-sm bg-zinc-100/80 dark:bg-zinc-900"
              title={`${index + 1}日 ${formatYuan(amount)}`}
            >
              {amount > 0 ? (
                <div className="w-full rounded-sm bg-zinc-800 dark:bg-zinc-100" style={{ height: barHeight(amount, peak) }} />
              ) : null}
            </div>
          ))}
        </div>
        <div className="mt-1.5 flex justify-between text-[10px] text-zinc-500">
          <span>1日</span>
          <span>{Math.ceil(amounts.length / 2)}日</span>
          <span>{amounts.length}日</span>
        </div>
      </div>
    </div>
  );
}

function MonthBars({ entries, kind, label }: { entries: LedgerEntry[]; kind: LedgerKind; label: string }) {
  const amounts = monthTotals(entries, kind);
  const peak = Math.max(0, ...amounts.map((item) => item[1]));
  return (
    <div>
      <h2 className="mb-2 text-sm font-medium">各月{label}</h2>
      <div className="flex items-end gap-2 overflow-x-auto" role="img" aria-label={`各月${label}`}>
        {amounts.map(([key, amount]) => (
          <div key={key} className="flex w-8 shrink-0 flex-col items-center" title={`${key} ${formatYuan(amount)}`}>
            <div className="flex h-24 w-full items-end rounded-sm bg-zinc-100/80 px-1 dark:bg-zinc-900">
              <div className="w-full rounded-sm bg-zinc-800 dark:bg-zinc-100" style={{ height: barHeight(amount, peak) }} />
            </div>
            <span className="mt-1.5 text-[10px] text-zinc-500">{Number(key.slice(5))}月</span>
          </div>
        ))}
      </div>
    </div>
  );
}
