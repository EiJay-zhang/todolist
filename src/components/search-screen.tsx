"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AppFrame } from "@/components/app-frame";
import { useQuery } from "@/components/use-query";
import { guideKindLabel, type GuideKind } from "@/lib/guides";
import { kindLabel, type LedgerKind } from "@/lib/ledger";
import { moodLabel } from "@/lib/moods";

type SessionResponse = { email: string | null };
type SearchResponse = {
  query: string;
  todos: { id: string; title: string; done: boolean }[];
  memos: { id: string; title: string; excerpt: string }[];
  notes?: { id: string; title: string; excerpt: string }[];
  diaries: { id: string; date: string; mood: string; excerpt: string }[];
  guides: { id: string; title: string; kind: GuideKind; place: string }[];
  vault?: { id: string; name: string; account: string }[];
  ledger?: { id: string; kind: LedgerKind; date: string; category: string; note: string }[];
  anniversaries?: { id: string; title: string }[];
  countdowns?: { id: string; title: string }[];
  spans?: { id: string; title: string }[];
};

const fieldClass =
  "min-w-0 flex-1 rounded-xl border border-zinc-200 bg-white/90 px-3 py-2.5 text-sm shadow-sm outline-none transition placeholder:text-zinc-400 focus:border-zinc-400 focus:ring-4 focus:ring-zinc-200/80 dark:border-zinc-800 dark:bg-zinc-950 dark:placeholder:text-zinc-500 dark:focus:ring-zinc-800";

export function SearchScreen() {
  const router = useRouter();
  const params = useSearchParams();
  const q = params.get("q")?.trim() ?? "";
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
    <AppFrame email={session.data.email} title="搜索" active="search">
      <SearchForm key={q} q={q} onSearch={(next) => router.push(`/search?q=${encodeURIComponent(next)}`)} />
      {q ? (
        <SearchResults q={q} />
      ) : (
        <p className="mt-4 text-sm leading-6 text-zinc-500">在待办、备忘录、随记、日记、攻略、账号、记账和日子里找。密码不会被搜到。</p>
      )}
    </AppFrame>
  );
}

function SearchForm({ q, onSearch }: { q: string; onSearch: (query: string) => void }) {
  const [draft, setDraft] = useState(q);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = draft.trim();
    if (!next) {
      return;
    }
    onSearch(next);
  }

  return (
    <form onSubmit={onSubmit} className="flex gap-2">
      <label htmlFor="search-q" className="sr-only">
        搜索
      </label>
      <input
        id="search-q"
        value={draft}
        maxLength={40}
        autoFocus
        placeholder="要找的内容"
        onChange={(event) => setDraft(event.target.value)}
        className={fieldClass}
      />
      <button
        type="submit"
        className="shrink-0 rounded-xl bg-zinc-950 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-zinc-800 dark:bg-zinc-50 dark:text-zinc-950 dark:hover:bg-white"
      >
        搜索
      </button>
    </form>
  );
}

function SearchResults({ q }: { q: string }) {
  const result = useQuery<SearchResponse>(`/api/search?q=${encodeURIComponent(q)}`);
  if (result.error && !result.data) {
    return <p className="mt-6 text-sm text-rose-700 dark:text-rose-400">{result.error}</p>;
  }
  if (!result.data) {
    return <p className="mt-6 text-sm text-zinc-500">加载中…</p>;
  }
  const groups = [
    {
      title: "待办",
      items: result.data.todos.map((item) => ({
        id: item.id,
        href: `/#item-${item.id}`,
        title: item.title,
        detail: item.done ? "已完成" : "",
      })),
    },
    {
      title: "备忘录",
      items: result.data.memos.map((item) => ({
        id: item.id,
        href: `/memo#item-${item.id}`,
        title: item.title,
        detail: item.excerpt && item.excerpt !== item.title ? item.excerpt : "",
      })),
    },
    {
      title: "随记",
      items: (result.data.notes ?? []).map((item) => ({
        id: item.id,
        href: `/notes#item-${item.id}`,
        title: item.title,
        detail: item.excerpt && item.excerpt !== item.title ? item.excerpt : "",
      })),
    },
    {
      title: "日记",
      items: result.data.diaries.map((item) => ({
        id: item.id,
        href: `/diary?date=${item.date}#item-${item.id}`,
        title: [item.date, moodLabel(item.mood)].filter(Boolean).join(" · "),
        detail: item.excerpt,
      })),
    },
    {
      title: "账号密码",
      items: (result.data.vault ?? []).map((item) => ({
        id: item.id,
        href: `/vault#item-${item.id}`,
        title: item.name,
        detail: item.account,
      })),
    },
    {
      title: "攻略",
      items: result.data.guides.map((item) => ({
        id: item.id,
        href: `/memo?section=guide#item-${item.id}`,
        title: item.title,
        detail: [guideKindLabel[item.kind], item.place].filter(Boolean).join(" · "),
      })),
    },
    {
      title: "记账",
      items: (result.data.ledger ?? []).map((item) => ({
        id: item.id,
        href: `/ledger?month=${item.date.slice(0, 7)}#item-${item.id}`,
        title: `${kindLabel(item.kind)} · ${item.category}`,
        detail: [item.date, item.note].filter(Boolean).join(" · "),
      })),
    },
    {
      title: "纪念日",
      items: (result.data.anniversaries ?? []).map((item) => ({
        id: item.id,
        href: `/days#item-${item.id}`,
        title: item.title,
        detail: "",
      })),
    },
    {
      title: "倒计时",
      items: (result.data.countdowns ?? []).map((item) => ({
        id: item.id,
        href: `/days?section=countdown#item-${item.id}`,
        title: item.title,
        detail: "",
      })),
    },
    {
      title: "跨度",
      items: (result.data.spans ?? []).map((item) => ({
        id: item.id,
        href: `/days?section=span#item-${item.id}`,
        title: item.title,
        detail: "",
      })),
    },
  ];
  const total = groups.reduce((sum, group) => sum + group.items.length, 0);
  if (total === 0) {
    return <p className="mt-6 text-sm text-zinc-500">没有找到。</p>;
  }
  return (
    <div className="mt-8 space-y-6">
      <p className="text-sm text-zinc-500">找到 {total} 条</p>
      {groups.map((group) =>
        group.items.length === 0 ? null : (
          <section key={group.title}>
            <h2 className="mb-2 text-sm font-medium text-zinc-500">{group.title}</h2>
            <ul className="overflow-hidden rounded-2xl border border-zinc-200 bg-white/60 dark:border-zinc-800 dark:bg-zinc-950/40">
              {group.items.map((item) => (
                <li key={item.id} className="border-b border-zinc-200 last:border-b-0 dark:border-zinc-800">
                  <Link href={item.href} className="block min-w-0 px-4 py-3 transition hover:bg-white dark:hover:bg-zinc-900">
                    <span className="block truncate text-sm font-medium">{item.title}</span>
                    {item.detail ? (
                      <span className="mt-1 block truncate text-sm text-zinc-500">{item.detail}</span>
                    ) : null}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ),
      )}
    </div>
  );
}
