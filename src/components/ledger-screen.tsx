"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AppFrame } from "@/components/app-frame";
import { ScrollToHash } from "@/components/scroll-to-hash";
import { LedgerCharts } from "@/components/ledger-charts";
import { CategoryPicker, KindToggle, LedgerRow } from "@/components/ledger-row";
import { useQuery } from "@/components/use-query";
import { api, errorMessage } from "@/lib/client-api";
import { formatLocalDate } from "@/lib/dates";
import { categoriesFor, formatYuan, parseYuan, type LedgerEntry, type LedgerKind } from "@/lib/ledger";

type SessionResponse = { email: string | null };
type LedgerResponse = { entries: LedgerEntry[]; categories?: string[] };
type Budget = { id: string; category: string; amount: number };
type BudgetResponse = { budgets: Budget[] };
type ImportResponse = { imported: number; skipped: { row: number; error: string }[] };
type MonthChoice = string | "all";

const fieldClass =
  "w-full rounded-xl border border-zinc-200 bg-white/90 px-3 py-2 text-sm shadow-sm outline-none transition focus:border-zinc-400 focus:ring-4 focus:ring-zinc-200/80 dark:border-zinc-800 dark:bg-zinc-950 dark:focus:ring-zinc-800";

const dateClass =
  "rounded-xl border border-zinc-200 bg-white/90 px-3 py-2 text-sm text-zinc-950 shadow-sm outline-none transition focus:border-zinc-400 focus:ring-4 focus:ring-zinc-200/80 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-50 dark:focus:ring-zinc-800";

function ledgerPath(month: MonthChoice) {
  return month === "all" ? "/api/ledger" : `/api/ledger?month=${month}`;
}

export function LedgerScreen() {
  const router = useRouter();
  const params = useSearchParams();
  const session = useQuery<SessionResponse>("/api/auth/session");
  const requested = params.get("month");
  const [month, setMonth] = useState<MonthChoice>(() =>
    requested && /^\d{4}-\d{2}$/.test(requested) ? requested : formatLocalDate(new Date()).slice(0, 7),
  );

  useEffect(() => {
    if (session.data && !session.data.email) {
      router.push("/login");
    }
  }, [router, session.data]);

  if (session.error && !session.data) {
    return <p className="text-sm text-rose-700 dark:text-rose-400">{session.error}</p>;
  }
  if (!session.data?.email) {
    return <p className="text-sm text-zinc-500">加载中…</p>;
  }

  return (
    <LedgerBook
      email={session.data.email}
      month={month}
      onMonth={setMonth}
    />
  );
}

function LedgerBook({
  email,
  month,
  onMonth,
}: {
  email: string;
  month: MonthChoice;
  onMonth: (month: MonthChoice) => void;
}) {
  const entries = useQuery<LedgerResponse>(ledgerPath(month));
  const budgets = useQuery<BudgetResponse>("/api/ledger/budgets");
  const fileRef = useRef<HTMLInputElement>(null);
  const [kind, setKind] = useState<LedgerKind>("expense");
  const [category, setCategory] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(() => formatLocalDate(new Date()));
  const [note, setNote] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);
  const [importMessage, setImportMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingMonth, setEditingMonth] = useState(month);
  if (editingMonth !== month) {
    setEditingMonth(month);
    setEditingId(null);
  }

  async function change(task: () => Promise<void>) {
    setActionError(null);
    try {
      await task();
      await entries.reload();
      return true;
    } catch (caught) {
      setActionError(errorMessage(caught));
      return false;
    }
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cents = parseYuan(amount);
    if (cents == null) {
      setActionError("请填写金额");
      return;
    }
    if (!category.trim()) {
      setActionError("请填写分类");
      return;
    }
    setPending(true);
    const created = await change(() =>
      api("/api/ledger", {
        method: "POST",
        body: JSON.stringify({
          kind,
          amount: cents,
          date,
          category: category.trim(),
          note,
        }),
      }),
    );
    setPending(false);
    if (created) {
      setAmount("");
      setNote("");
      setDate(formatLocalDate(new Date()));
    }
  }

  async function onImport(file: File) {
    setImportMessage(null);
    setActionError(null);
    const body = new FormData();
    body.set("file", file);
    setPending(true);
    try {
      const result = await api<ImportResponse>("/api/ledger/import", { method: "POST", body });
      await entries.reload();
      const skipped = result.skipped
        .slice(0, 3)
        .map((item) => `第 ${item.row} 行${item.error}`)
        .join("，");
      setImportMessage(
        result.skipped.length > 0
          ? `导入了 ${result.imported} 条，跳过 ${result.skipped.length} 条。${skipped}`
          : `导入了 ${result.imported} 条。`,
      );
    } catch (caught) {
      setActionError(errorMessage(caught));
    } finally {
      setPending(false);
    }
  }

  async function onExport() {
    setActionError(null);
    const path = month === "all" ? "/api/ledger/export" : `/api/ledger/export?month=${month}`;
    try {
      const response = await fetch(path, { credentials: "same-origin", cache: "no-store" });
      if (!response.ok) {
        const payload: unknown = await response.json().catch(() => null);
        const message =
          payload && typeof payload === "object" && "error" in payload && typeof payload.error === "string"
            ? payload.error
            : "导出失败";
        setActionError(message);
        return;
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = month === "all" ? "账单.csv" : `账单-${month}.csv`;
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      setActionError("导出失败");
    }
  }

  const loadError = entries.error && !entries.data ? entries.error : null;
  if (loadError) {
    return <p className="text-sm text-rose-700 dark:text-rose-400">{loadError}</p>;
  }
  if (!entries.data) {
    return <p className="text-sm text-zinc-500">加载中…</p>;
  }

  const knownCategories = entries.data.categories ?? [];
  const income = entries.data.entries.filter((item) => item.kind === "income").reduce((sum, item) => sum + item.amount, 0);
  const expense = entries.data.entries.filter((item) => item.kind === "expense").reduce((sum, item) => sum + item.amount, 0);
  const balance = income - expense;

  return (
    <AppFrame email={email} title="记账" active="ledger">
      <ScrollToHash ready />
      <p className="mb-4 text-sm text-zinc-500">记下收入和支出，也可以给分类设每月预算。可以导入表格，也可以把当前账单导出。</p>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div className="flex items-end gap-2">
          <label className="flex flex-col gap-1 text-xs text-zinc-500">
            月份
            <input
              type="month"
              value={month === "all" ? "" : month}
              onChange={(event) => onMonth(event.target.value || "all")}
              className={dateClass}
            />
          </label>
          <button type="button" onClick={() => onMonth("all")} className="pb-2 text-sm text-zinc-500">
            全部
          </button>
        </div>
        <div className="flex gap-3 text-sm">
          <button type="button" onClick={() => fileRef.current?.click()} disabled={pending} className="text-zinc-600 dark:text-zinc-400">
            导入
          </button>
          <button type="button" onClick={() => void onExport()} className="text-zinc-600 dark:text-zinc-400">
            导出
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".csv,text/csv,text/plain"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) {
                void onImport(file);
              }
            }}
          />
        </div>
      </div>
      <dl className="mb-6 grid grid-cols-3 gap-2 text-sm">
        <div>
          <dt className="text-xs text-zinc-500">收入</dt>
          <dd className="tabular-nums">{formatYuan(income)}</dd>
        </div>
        <div>
          <dt className="text-xs text-zinc-500">支出</dt>
          <dd className="tabular-nums">{formatYuan(expense)}</dd>
        </div>
        <div>
          <dt className="text-xs text-zinc-500">结余</dt>
          <dd className="tabular-nums">{balance < 0 ? "-" : ""}{formatYuan(balance)}</dd>
        </div>
      </dl>
      <LedgerCharts entries={entries.data.entries} month={month} />
      <BudgetPanel
        month={month}
        entries={entries.data.entries}
        budgets={budgets.data?.budgets ?? []}
        onSave={(category, amount) =>
          change(async () => {
            await api("/api/ledger/budgets", {
              method: "PUT",
              body: JSON.stringify({ category, amount }),
            });
            await budgets.reload();
          })
        }
        onDelete={(id) =>
          change(async () => {
            await api(`/api/ledger/budgets/${id}`, { method: "DELETE" });
            await budgets.reload();
          })
        }
      />
      <form onSubmit={(event) => void onSubmit(event)} className="flex flex-col gap-3">
        <KindToggle
          value={kind}
          onChange={(next) => {
            setKind(next);
            const previous = categoriesFor(kind);
            const upcoming = categoriesFor(next);
            if (previous.includes(category) && !upcoming.includes(category)) {
              setCategory("");
            }
          }}
        />
        <CategoryPicker
          kind={kind}
          value={category}
          extra={customCategories(kind, knownCategories, budgets.data?.budgets ?? [])}
          onChange={setCategory}
        />
        <label className="flex flex-col gap-1 text-xs text-zinc-500">
          分类
          <input
            value={category}
            maxLength={40}
            placeholder="分类"
            onChange={(event) => setCategory(event.target.value)}
            className={fieldClass}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs text-zinc-500">
          金额
          <input
            value={amount}
            inputMode="decimal"
            placeholder="0.00"
            onChange={(event) => setAmount(event.target.value)}
            className={fieldClass}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs text-zinc-500">
          日期
          <input type="date" required value={date} onChange={(event) => setDate(event.target.value)} className={dateClass} />
        </label>
        <label className="flex flex-col gap-1 text-xs text-zinc-500">
          备注
          <input value={note} maxLength={200} placeholder="备注" onChange={(event) => setNote(event.target.value)} className={fieldClass} />
        </label>
        <div>
          <button
            type="submit"
            disabled={pending}
            className="rounded-xl bg-zinc-950 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-zinc-800 disabled:opacity-60 dark:bg-zinc-50 dark:text-zinc-950 dark:hover:bg-white"
          >
            记下
          </button>
        </div>
      </form>
      {actionError ? <p className="mt-3 text-sm text-rose-700 dark:text-rose-400">{actionError}</p> : null}
      {importMessage ? <p className="mt-3 text-sm text-zinc-500">{importMessage}</p> : null}
      {entries.data.entries.length === 0 ? (
        <p className="mt-8 text-sm text-zinc-500">{month === "all" ? "还没有账单。" : "这个月还没有账单。"}</p>
      ) : (
        <ul className="mt-8 overflow-hidden rounded-2xl border border-zinc-200 bg-white/60 px-4 dark:border-zinc-800 dark:bg-zinc-950/40">
          {entries.data.entries.map((item) => (
            <LedgerRow
              key={item.id}
              itemId={item.id}
              kind={item.kind}
              amount={item.amount}
              date={item.date}
              category={item.category}
              note={item.note}
              extra={customCategories(item.kind, knownCategories, budgets.data?.budgets ?? [])}
              editing={editingId === item.id}
              onEdit={() => setEditingId(item.id)}
              onClose={() => setEditingId((current) => (current === item.id ? null : current))}
              onSave={(input) =>
                change(() =>
                  api(`/api/ledger/${item.id}`, {
                    method: "PATCH",
                    body: JSON.stringify(input),
                  }),
                )
              }
              onDelete={() => change(() => api(`/api/ledger/${item.id}`, { method: "DELETE" }))}
            />
          ))}
        </ul>
      )}
    </AppFrame>
  );
}

function customCategories(kind: LedgerKind, categories: string[], budgets: Budget[]) {
  const known = new Set<string>([...categories, ...budgets.map((item) => item.category)]);
  return [...known].filter((item) => !categoriesFor(kind).includes(item));
}

function BudgetPanel({
  month,
  entries,
  budgets,
  onSave,
  onDelete,
}: {
  month: MonthChoice;
  entries: LedgerEntry[];
  budgets: Budget[];
  onSave: (category: string, amount: number) => Promise<boolean>;
  onDelete: (id: string) => Promise<boolean>;
}) {
  const [category, setCategory] = useState("");
  const [amount, setAmount] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const budgetMonth = month === "all" ? formatLocalDate(new Date()).slice(0, 7) : month;
  const spent = new Map<string, number>();
  for (const entry of entries) {
    if (entry.kind !== "expense" || !entry.date.startsWith(budgetMonth)) {
      continue;
    }
    spent.set(entry.category, (spent.get(entry.category) ?? 0) + entry.amount);
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cents = parseYuan(amount);
    if (!category.trim()) {
      setError("请填写分类");
      return;
    }
    if (cents == null) {
      setError("请填写金额");
      return;
    }
    setPending(true);
    setError(null);
    const saved = await onSave(category.trim(), cents);
    setPending(false);
    if (saved) {
      setCategory("");
      setAmount("");
    }
  }

  return (
    <section className="mb-8 space-y-3" aria-label="月预算">
      <h2 className="text-sm font-medium text-zinc-500">{month === "all" ? "本月预算" : "这个月的预算"}</h2>
      {budgets.length === 0 ? <p className="text-sm text-zinc-500">还没有预算。设一个分类，就能看到这个月还剩多少。</p> : null}
      {budgets.length > 0 ? (
        <ul className="space-y-2 text-sm">
          {budgets.map((item) => {
            const used = spent.get(item.category) ?? 0;
            const left = item.amount - used;
            return (
              <li key={item.id} className="flex items-baseline justify-between gap-3">
                <span>
                  {item.category} · 预算 {formatYuan(item.amount)} · {left < 0 ? `超出 ${formatYuan(-left)}` : `还剩 ${formatYuan(left)}`}
                </span>
                <button
                  type="button"
                  className="text-zinc-500 hover:text-rose-700"
                  onClick={() => {
                    if (window.confirm(`删除${item.category}的预算？`)) {
                      void onDelete(item.id);
                    }
                  }}
                >
                  删除
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
      <form onSubmit={(event) => void onSubmit(event)} className="flex flex-col gap-2 sm:flex-row">
        <input
          value={category}
          maxLength={40}
          placeholder="分类"
          aria-label="预算分类"
          onChange={(event) => setCategory(event.target.value)}
          className={fieldClass}
        />
        <input
          value={amount}
          inputMode="decimal"
          placeholder="每月金额"
          aria-label="预算金额"
          onChange={(event) => setAmount(event.target.value)}
          className={fieldClass}
        />
        <button
          type="submit"
          disabled={pending}
          className="rounded-xl bg-zinc-950 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-zinc-800 disabled:opacity-60 dark:bg-zinc-50 dark:text-zinc-950 dark:hover:bg-white"
        >
          设预算
        </button>
      </form>
      {error ? <p className="text-sm text-rose-700 dark:text-rose-400">{error}</p> : null}
    </section>
  );
}
