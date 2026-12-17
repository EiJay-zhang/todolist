"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AppFrame } from "@/components/app-frame";
import { useQuery } from "@/components/use-query";
import { guideKindLabel, type GuideKind } from "@/lib/guides";
import { moodLabel } from "@/lib/moods";

type SessionResponse = { email: string | null };
type SearchResponse = {
  query: string;
  todos: { id: string; title: string; done: boolean }[];
  memos: { id: string; title: string; excerpt: string }[];
  diaries: { id: string; date: string; mood: string; excerpt: string }[];
  guides: { id: string; title: string; kind: GuideKind; place: string }[];
};

const fieldClass =
  "min-w-0 flex-1 rounded-xl border border-zinc-200 bg-white/90 px-3 py-2 text-sm shadow-sm outline-none transition focus:border-zinc-400 focus:ring-4 focus:ring-zinc-200/80 dark:border-zinc-800 dark:bg-zinc-950 dark:focus:ring-zinc-800";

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
      {q ? <SearchResults q={q} /> : <p className="mt-6 text-sm text-zinc-500">搜标题和正文。</p>}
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
        placeholder="待办、备忘录、日记、攻略"
        onChange={(event) => setDraft(event.target.value)}
        className={fieldClass}
      />
      <button
        type="submit"
        className="rounded-xl bg-zinc-950 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-zinc-800 dark:bg-zinc-50 dark:text-zinc-950 dark:hover:bg-white"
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
      href: "/",
      items: result.data.todos.map((item) => ({
        id: item.id,
        label: item.done ? `${item.title} · 已完成` : item.title,
      })),
    },
    {
      title: "备忘录",
      href: "/memo",
      items: result.data.memos.map((item) => ({
        id: item.id,
        label: item.excerpt ? `${item.title} · ${item.excerpt}` : item.title,
      })),
    },
    {
      title: "日记",
      href: "/diary",
      items: result.data.diaries.map((item) => ({
        id: item.id,
        label: [item.date, moodLabel(item.mood), item.excerpt].filter(Boolean).join(" · "),
      })),
    },
    {
      title: "攻略",
      href: "/guides",
      items: result.data.guides.map((item) => ({
        id: item.id,
        label: [guideKindLabel[item.kind], item.title, item.place].filter(Boolean).join(" · "),
      })),
    },
  ];
  const total = groups.reduce((sum, group) => sum + group.items.length, 0);
  if (total === 0) {
    return <p className="mt-6 text-sm text-zinc-500">没有找到。</p>;
  }
  return (
    <div className="mt-8 space-y-6">
      {groups.map((group) =>
        group.items.length === 0 ? null : (
          <section key={group.title} className="space-y-2">
            <h2 className="text-sm font-medium text-zinc-500">{group.title}</h2>
            <ul className="space-y-1 text-sm">
              {group.items.map((item) => (
                <li key={item.id}>
                  <Link href={group.href} className="hover:text-zinc-950 dark:hover:text-zinc-50">
                    {item.label}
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
