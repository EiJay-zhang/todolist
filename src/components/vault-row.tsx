"use client";

import { useState, type FormEvent } from "react";
import { errorMessage } from "@/lib/client-api";

const fieldClass =
  "w-full rounded-xl border border-zinc-200 bg-white/90 px-3 py-2 text-sm shadow-sm outline-none transition focus:border-zinc-400 focus:ring-4 focus:ring-zinc-200/80 dark:border-zinc-800 dark:bg-zinc-950 dark:focus:ring-zinc-800";

export function VaultRow({
  itemId,
  name,
  account,
  password,
  note,
  editing,
  onEdit,
  onClose,
  onSave,
  onDelete,
}: {
  itemId: string;
  name: string;
  account: string;
  password: string;
  note: string;
  editing: boolean;
  onEdit: () => void;
  onClose: () => void;
  onSave: (input: { name: string; account: string; password: string; note: string }) => Promise<boolean>;
  onDelete: () => Promise<boolean>;
}) {
  const [shown, setShown] = useState(false);
  const [copied, setCopied] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onCopy() {
    setError(null);
    try {
      await navigator.clipboard.writeText(password);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setError("复制失败");
    }
  }

  if (editing) {
    return (
      <VaultEdit
        itemId={itemId}
        name={name}
        account={account}
        note={note}
        onClose={onClose}
        onSave={onSave}
      />
    );
  }

  return (
    <li id={`item-${itemId}`} className="border-b border-zinc-200 py-4 last:border-b-0 dark:border-zinc-800">
      <div className="flex items-start gap-3">
        <button
          type="button"
          onClick={() => {
            setShown(false);
            onEdit();
          }}
          className="min-w-0 flex-1 text-left"
        >
          <span className="block truncate text-sm font-medium">{name}</span>
          <span className="mt-1 block truncate text-sm text-zinc-600 dark:text-zinc-400">{account}</span>
          <span className="mt-1 block truncate font-mono text-sm">
            {password ? (shown ? password : "••••••••") : "这条密码无法打开，请重新填写"}
          </span>
          {note ? <span className="mt-1 block text-sm text-zinc-500">{note}</span> : null}
        </button>
        <div className="flex shrink-0 flex-col items-end gap-2 text-sm text-zinc-500">
          {password ? (
            <button type="button" onClick={() => setShown((current) => !current)}>
              {shown ? "隐藏" : "显示"}
            </button>
          ) : null}
          {password ? (
            <button type="button" onClick={() => void onCopy()}>
              {copied ? "已复制" : "复制"}
            </button>
          ) : null}
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              if (!window.confirm("删除这条账号密码？")) {
                return;
              }
              setPending(true);
              void onDelete().finally(() => setPending(false));
            }}
            className="hover:text-rose-700 disabled:opacity-60"
          >
            删除
          </button>
        </div>
      </div>
      {error ? <p className="mt-2 text-sm text-rose-700 dark:text-rose-400">{error}</p> : null}
    </li>
  );
}

function VaultEdit({
  itemId,
  name,
  account,
  note,
  onClose,
  onSave,
}: {
  itemId: string;
  name: string;
  account: string;
  note: string;
  onClose: () => void;
  onSave: (input: { name: string; account: string; password: string; note: string }) => Promise<boolean>;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setError(null);
    try {
      const saved = await onSave({
        name: String(form.get("name") ?? ""),
        account: String(form.get("account") ?? ""),
        password: String(form.get("password") ?? ""),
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
      <form onSubmit={(event) => void onSubmit(event)} className="flex flex-col gap-2" autoComplete="off">
        <input name="name" required maxLength={80} defaultValue={name} aria-label="名称" className={fieldClass} />
        <input name="account" required maxLength={200} defaultValue={account} aria-label="账号" className={fieldClass} />
        <input
          name="password"
          type="password"
          maxLength={500}
          autoComplete="new-password"
          placeholder="留空则不改密码"
          aria-label="密码"
          className={fieldClass}
        />
        <input name="note" maxLength={500} defaultValue={note} aria-label="备注" placeholder="备注" className={fieldClass} />
        <div className="flex gap-3 text-sm">
          <button type="submit" disabled={pending}>
            保存
          </button>
          <button type="button" onClick={onClose} className="text-zinc-500">
            取消
          </button>
        </div>
      </form>
      {error ? <p className="mt-2 text-sm text-rose-700 dark:text-rose-400">{error}</p> : null}
    </li>
  );
}
