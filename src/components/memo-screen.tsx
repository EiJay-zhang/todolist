"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AppFrame } from "@/components/app-frame";
import { GuideScreen } from "@/components/guide-screen";
import { MemoRow } from "@/components/memo-row";
import { ScrollToHash } from "@/components/scroll-to-hash";
import { SectionNav } from "@/components/section-nav";
import { useQuery } from "@/components/use-query";
import { api, errorMessage } from "@/lib/client-api";
import type { MemoItem } from "@/lib/memos";

type SessionResponse = { email: string | null };
type MemoResponse = { memos: MemoItem[] };

const fieldClass =
  "w-full rounded-xl border border-zinc-200 bg-white/90 px-3 py-2 text-sm shadow-sm outline-none transition focus:border-zinc-400 focus:ring-4 focus:ring-zinc-200/80 dark:border-zinc-800 dark:bg-zinc-950 dark:focus:ring-zinc-800";

const sections = [
  { id: "memo", label: "备忘录" },
  { id: "guide", label: "攻略" },
] as const;

type Section = (typeof sections)[number]["id"];

function sectionOf(value: string | null): Section {
  return value === "guide" ? "guide" : "memo";
}

function sectionHref(section: Section) {
  return section === "memo" ? "/memo" : "/memo?section=guide";
}

export function MemoScreen() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const section = sectionOf(searchParams.get("section"));
  const session = useQuery<SessionResponse>("/api/auth/session");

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
    <AppFrame email={session.data.email} title="备忘录" active="memo">
      <SectionNav label="备忘录" items={sections} current={section} hrefFor={sectionHref} />
      {section === "guide" ? <GuideScreen embedded /> : <MemoList />}
    </AppFrame>
  );
}

function MemoList() {
  const memos = useQuery<MemoResponse>("/api/memos");
  const [actionError, setActionError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function change(task: () => Promise<void>) {
    setActionError(null);
    try {
      await task();
      await memos.reload();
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
      api("/api/memos", {
        method: "POST",
        body: JSON.stringify({
          title: payload.get("title"),
          body: payload.get("body"),
        }),
      }),
    );
    setPending(false);
    if (created) {
      form.reset();
    }
  }

  const loadError = (memos.error && !memos.data && memos.error) || null;
  if (loadError) {
    return <p className="text-sm text-rose-700 dark:text-rose-400">{loadError}</p>;
  }
  if (!memos.data) {
    return <p className="text-sm text-zinc-500">加载中…</p>;
  }

  return (
    <>
      <ScrollToHash ready />
      <form onSubmit={(event) => void onSubmit(event)} className="flex flex-col gap-2">
        <label htmlFor="memo-title" className="sr-only">
          标题
        </label>
        <input
          id="memo-title"
          name="title"
          required
          maxLength={200}
          placeholder="标题"
          className={fieldClass}
        />
        <label htmlFor="memo-body" className="sr-only">
          内容
        </label>
        <textarea
          id="memo-body"
          name="body"
          maxLength={8000}
          rows={4}
          placeholder="写点什么"
          className={fieldClass}
        />
        <div>
          <button
            type="submit"
            disabled={pending}
            className="rounded-xl bg-zinc-950 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-zinc-800 disabled:opacity-60 dark:bg-zinc-50 dark:text-zinc-950 dark:hover:bg-white"
          >
            添加
          </button>
        </div>
      </form>
      {actionError ? (
        <p className="mt-3 text-sm text-rose-700 dark:text-rose-400">{actionError}</p>
      ) : null}
      {memos.data.memos.length === 0 ? (
        <p className="mt-8 text-sm text-zinc-500">还没有备忘录。</p>
      ) : (
        <ul className="mt-8 overflow-hidden rounded-2xl border border-zinc-200 bg-white/60 px-4 dark:border-zinc-800 dark:bg-zinc-950/40">
          {memos.data.memos.map((item) => (
            <MemoRow
              key={item.id}
              itemId={item.id}
              title={item.title}
              body={item.body}
              updatedAt={item.updatedAt}
              onSave={(input) =>
                change(() =>
                  api(`/api/memos/${item.id}`, {
                    method: "PATCH",
                    body: JSON.stringify(input),
                  }),
                )
              }
              onDelete={() => change(() => api(`/api/memos/${item.id}`, { method: "DELETE" }))}
            />
          ))}
        </ul>
      )}
    </>
  );
}
