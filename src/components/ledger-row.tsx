"use client";

import { useState, type FormEvent } from "react";
import { errorMessage } from "@/lib/client-api";
import { formatDayLabel } from "@/lib/dates";
import {
  categoriesFor,
  formatYuan,
  kindLabel,
  parseYuan,
  type LedgerKind,
} from "@/lib/ledger";

const fieldClass =
  "w-full rounded-xl border border-zinc-200 bg-white/90 px-3 py-2 text-sm shadow-sm outline-none transition focus:border-zinc-400 focus:ring-4 focus:ring-zinc-200/80 dark:border-zinc-800 dark:bg-zinc-950 dark:focus:ring-zinc-800";

const dateClass =
  "rounded-xl border border-zinc-200 bg-white/90 px-3 py-2 text-sm text-zinc-950 shadow-sm outline-none transition focus:border-zinc-400 focus:ring-4 focus:ring-zinc-200/80 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-50 dark:focus:ring-zinc-800";

export function KindToggle({
  value,
  onChange,
}: {
  value: LedgerKind;
  onChange: (kind: LedgerKind) => void;
}) {
  return (
    <div className="flex w-fit gap-1 rounded-full bg-zinc-100 p-1 dark:bg-zinc-950/60" role="group" aria-label="收支">
      {(["expense", "income"] as const).map((kind) => {
        const current = value === kind;
        return (
          <button
            key={kind}
            type="button"
            aria-pressed={current}
            onClick={() => onChange(kind)}
            className={`rounded-full px-3 py-1 text-sm transition ${
              current
                ? "bg-white font-medium text-zinc-950 shadow-sm dark:bg-zinc-50 dark:text-zinc-950"
                : "text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-50"
            }`}
          >
            {kindLabel(kind)}
          </button>
        );
      })}
    </div>
  );
}

export function CategoryPicker({
  kind,
  value,
  extra = [],
  onChange,
}: {
  kind: LedgerKind;
  value: string;
  extra?: string[];
  onChange: (category: string) => void;
}) {
  const presets = categoriesFor(kind);
  const options = [...presets, ...extra.filter((item) => !presets.includes(item))];
  return (
    <div className="flex flex-wrap gap-1" role="group" aria-label="分类">
      {options.map((item) => {
        const current = value === item;
        return (
          <button
            key={item}
            type="button"
            aria-pressed={current}
            onClick={() => onChange(item)}
            className={`rounded-full px-3 py-1.5 text-sm transition ${
              current
                ? "bg-zinc-950 font-medium text-white dark:bg-zinc-50 dark:text-zinc-950"
                : "bg-zinc-100 text-zinc-600 hover:text-zinc-950 dark:bg-zinc-950/60 dark:text-zinc-400 dark:hover:text-zinc-50"
            }`}
          >
            {item}
          </button>
        );
      })}
    </div>
  );
}

export function LedgerRow({
  itemId,
  kind,
  amount,
  date,
  category,
  note,
  extra = [],
  editing,
  onEdit,
  onClose,
  onSave,
  onDelete,
}: {
  itemId: string;
  kind: LedgerKind;
  amount: number;
  date: string;
  category: string;
  note: string;
  extra?: string[];
  editing: boolean;
  onEdit: () => void;
  onClose: () => void;
  onSave: (input: { kind: LedgerKind; amount: number; date: string; category: string; note: string }) => Promise<boolean>;
  onDelete: () => Promise<boolean>;
}) {
  const [pending, setPending] = useState(false);

  if (editing) {
    return (
      <LedgerEdit
        itemId={itemId}
        kind={kind}
        amount={amount}
        date={date}
        category={category}
        note={note}
        extra={extra}
        onClose={onClose}
        onSave={onSave}
      />
    );
  }

  return (
    <li id={`item-${itemId}`} className="border-b border-zinc-200 py-4 last:border-b-0 dark:border-zinc-800">
      <div className="flex items-start gap-3">
        <button type="button" onClick={onEdit} className="min-w-0 flex-1 text-left">
          <span className="flex items-baseline justify-between gap-3">
            <span className="truncate text-sm font-medium">
              {kindLabel(kind)} · {category}
            </span>
            <span className="shrink-0 tabular-nums text-sm font-medium">
              {kind === "expense" ? "−" : "+"}{formatYuan(amount)}
            </span>
          </span>
          <span className="mt-1 block text-xs text-zinc-500">{formatDayLabel(date)}</span>
          {note ? <span className="mt-1 block text-sm text-zinc-600 dark:text-zinc-400">{note}</span> : null}
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            if (!window.confirm("删除这笔账？")) {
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

function LedgerEdit({
  itemId,
  kind,
  amount,
  date,
  category,
  note,
  extra,
  onClose,
  onSave,
}: {
  itemId: string;
  kind: LedgerKind;
  amount: number;
  date: string;
  category: string;
  note: string;
  extra: string[];
  onClose: () => void;
  onSave: (input: { kind: LedgerKind; amount: number; date: string; category: string; note: string }) => Promise<boolean>;
}) {
  const [draftKind, setDraftKind] = useState<LedgerKind>(kind);
  const [draftCategory, setDraftCategory] = useState(category);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const cents = parseYuan(String(form.get("amount") ?? ""));
    if (cents == null) {
      setError("请填写金额");
      return;
    }
    setPending(true);
    setError(null);
    try {
      const saved = await onSave({
        kind: draftKind,
        amount: cents,
        date: String(form.get("date") ?? ""),
        category: draftCategory.trim(),
        note: String(form.get("note") ?? ""),
      });
      if (saved) {
        onClose();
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
        <KindToggle
          value={draftKind}
          onChange={(next) => {
            setDraftKind(next);
            const previous = categoriesFor(draftKind);
            const upcoming = categoriesFor(next);
            if (previous.includes(draftCategory) && !upcoming.includes(draftCategory)) {
              setDraftCategory("");
            }
          }}
        />
        <CategoryPicker kind={draftKind} value={draftCategory} extra={extra} onChange={setDraftCategory} />
        <input
          name="category"
          value={draftCategory}
          maxLength={40}
          aria-label="分类"
          placeholder="其他分类"
          onChange={(event) => setDraftCategory(event.target.value)}
          className={fieldClass}
        />
        <div className="grid gap-2 sm:grid-cols-2">
          <input
            name="amount"
            defaultValue={formatYuan(amount)}
            inputMode="decimal"
            required
            aria-label="金额"
            className={fieldClass}
          />
          <input name="date" type="date" required defaultValue={date} aria-label="日期" className={`${dateClass} w-full`} />
        </div>
        <input name="note" defaultValue={note} maxLength={200} aria-label="备注" placeholder="备注" className={fieldClass} />
        <div className="flex gap-3">
          <button type="submit" disabled={pending} className="text-sm">
            保存
          </button>
          <button type="button" onClick={onClose} className="text-sm text-zinc-500">
            取消
          </button>
        </div>
      </form>
      {error ? <p className="mt-2 text-sm text-rose-700 dark:text-rose-400">{error}</p> : null}
    </li>
  );
}
