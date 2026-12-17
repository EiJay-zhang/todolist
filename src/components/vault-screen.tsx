"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AppFrame } from "@/components/app-frame";
import { ScrollToHash } from "@/components/scroll-to-hash";
import { VaultRow } from "@/components/vault-row";
import { useQuery } from "@/components/use-query";
import { api, errorMessage } from "@/lib/client-api";
import type { VaultItem } from "@/lib/vault";

type SessionResponse = { email: string | null };
type VaultResponse = { entries: VaultItem[] };

const fieldClass =
  "w-full rounded-xl border border-zinc-200 bg-white/90 px-3 py-2 text-sm shadow-sm outline-none transition focus:border-zinc-400 focus:ring-4 focus:ring-zinc-200/80 dark:border-zinc-800 dark:bg-zinc-950 dark:focus:ring-zinc-800";

export function VaultScreen() {
  const router = useRouter();
  const session = useQuery<SessionResponse>("/api/auth/session");
  const entries = useQuery<VaultResponse>("/api/vault");
  const [query, setQuery] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  useEffect(() => {
    if (session.data && !session.data.email) {
      router.push("/login");
    }
  }, [router, session.data]);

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
    const form = event.currentTarget;
    const payload = new FormData(form);
    setPending(true);
    const created = await change(() =>
      api("/api/vault", {
        method: "POST",
        body: JSON.stringify({
          name: payload.get("name"),
          account: payload.get("account"),
          password: payload.get("password"),
          note: payload.get("note"),
        }),
      }),
    );
    setPending(false);
    if (created) {
      form.reset();
    }
  }

  const loadError =
    (session.error && !session.data && session.error) ||
    (entries.error && !entries.data && entries.error) ||
    null;
  if (loadError) {
    return <p className="text-sm text-rose-700 dark:text-rose-400">{loadError}</p>;
  }
  if (!session.data?.email || !entries.data) {
    return <p className="text-sm text-zinc-500">加载中…</p>;
  }

  const needle = query.trim().toLowerCase();
  const visible = entries.data.entries.filter((item) => {
    if (!needle) {
      return true;
    }
    return item.name.toLowerCase().includes(needle) || item.account.toLowerCase().includes(needle);
  });

  return (
    <AppFrame email={session.data.email} title="账号密码" active="vault">
      <ScrollToHash ready />
      <p className="mb-4 text-sm text-zinc-500">记下各个网站和应用的账号密码。只有这个账号能看到，默认不显示明文。</p>
      <form onSubmit={(event) => void onSubmit(event)} className="flex flex-col gap-2" autoComplete="off">
        <input name="name" required maxLength={80} placeholder="名称，比如网站或应用" className={fieldClass} />
        <input name="account" required maxLength={200} placeholder="账号" autoComplete="off" className={fieldClass} />
        <input
          name="password"
          type="password"
          required
          maxLength={500}
          placeholder="密码"
          autoComplete="new-password"
          className={fieldClass}
        />
        <input name="note" maxLength={500} placeholder="备注" className={fieldClass} />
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
      {entries.data.entries.length === 0 ? (
        <p className="mt-8 text-sm text-zinc-500">还没有记下的账号。</p>
      ) : (
        <>
          <label className="mt-8 block">
            <span className="sr-only">在账号密码里找</span>
            <input
              value={query}
              maxLength={40}
              placeholder="按名称或账号查找"
              onChange={(event) => setQuery(event.target.value)}
              className={fieldClass}
            />
          </label>
          {visible.length === 0 ? (
            <p className="mt-6 text-sm text-zinc-500">没有找到。</p>
          ) : (
            <ul className="mt-4 overflow-hidden rounded-2xl border border-zinc-200 bg-white/60 px-4 dark:border-zinc-800 dark:bg-zinc-950/40">
              {visible.map((item) => (
                <VaultRow
                  key={item.id}
                  itemId={item.id}
                  name={item.name}
                  account={item.account}
                  password={item.password}
                  note={item.note}
                  editing={editingId === item.id}
                  onEdit={() => setEditingId(item.id)}
                  onClose={() => setEditingId((current) => (current === item.id ? null : current))}
                  onSave={(input) =>
                    change(() =>
                      api(`/api/vault/${item.id}`, {
                        method: "PATCH",
                        body: JSON.stringify({
                          name: input.name,
                          account: input.account,
                          note: input.note,
                          ...(input.password ? { password: input.password } : {}),
                        }),
                      }),
                    )
                  }
                  onDelete={() => change(() => api(`/api/vault/${item.id}`, { method: "DELETE" }))}
                />
              ))}
            </ul>
          )}
        </>
      )}
    </AppFrame>
  );
}
