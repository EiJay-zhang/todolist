"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AnniversaryRow } from "@/components/anniversary-row";
import { AppFrame } from "@/components/app-frame";
import { useQuery } from "@/components/use-query";
import { api, errorMessage } from "@/lib/client-api";
import type { AnniversaryItem } from "@/lib/anniversaries";

type SessionResponse = { email: string | null };
type AnniversaryResponse = { anniversaries: AnniversaryItem[] };

const fieldClass =
  "min-w-0 flex-1 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-950";

export function AnniversaryScreen() {
  const router = useRouter();
  const session = useQuery<SessionResponse>("/api/auth/session");
  const anniversaries = useQuery<AnniversaryResponse>("/api/anniversaries");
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
      await anniversaries.reload();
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
      api("/api/anniversaries", {
        method: "POST",
        body: JSON.stringify({
          title: payload.get("title"),
          date: payload.get("date"),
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
    (anniversaries.error && !anniversaries.data && anniversaries.error) ||
    null;
  if (loadError) {
    return <p className="text-sm text-rose-700 dark:text-rose-400">{loadError}</p>;
  }
  if (!session.data?.email || !anniversaries.data) {
    return <p className="text-sm text-zinc-500">加载中…</p>;
  }

  return (
    <AppFrame email={session.data.email} title="纪念日" active="anniversary">
      <form onSubmit={(event) => void onSubmit(event)} className="flex flex-col gap-2 sm:flex-row">
        <label htmlFor="anniversary-title" className="sr-only">
          名称
        </label>
        <input
          id="anniversary-title"
          name="title"
          required
          maxLength={200}
          placeholder="纪念日名称"
          className={fieldClass}
        />
        <label htmlFor="anniversary-date" className="sr-only">
          日期
        </label>
        <input
          id="anniversary-date"
          name="date"
          type="date"
          required
          className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-950"
        />
        <button
          type="submit"
          disabled={pending}
          className="rounded-lg bg-zinc-950 px-4 py-2 text-sm font-medium text-white disabled:opacity-60 dark:bg-zinc-50 dark:text-zinc-950"
        >
          添加
        </button>
      </form>
      {actionError ? (
        <p className="mt-3 text-sm text-rose-700 dark:text-rose-400">{actionError}</p>
      ) : null}
      {anniversaries.data.anniversaries.length === 0 ? (
        <p className="mt-8 text-sm text-zinc-500">还没有纪念日。每年都会再提醒一次。</p>
      ) : (
        <ul className="mt-8 divide-y divide-zinc-200 border-y border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
          {anniversaries.data.anniversaries.map((item) => (
            <AnniversaryRow
              key={item.id}
              title={item.title}
              date={item.date}
              label={item.label}
              onSave={(input) =>
                change(() =>
                  api(`/api/anniversaries/${item.id}`, {
                    method: "PATCH",
                    body: JSON.stringify(input),
                  }),
                )
              }
              onDelete={() =>
                change(() => api(`/api/anniversaries/${item.id}`, { method: "DELETE" }))
              }
            />
          ))}
        </ul>
      )}
    </AppFrame>
  );
}
