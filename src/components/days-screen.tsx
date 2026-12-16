"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AnniversaryPanel } from "@/components/anniversary-screen";
import { AppFrame } from "@/components/app-frame";
import { CountdownPanel } from "@/components/countdown-screen";
import { SpanPanel } from "@/components/span-screen";
import { useQuery } from "@/components/use-query";

type SessionResponse = { email: string | null };

const sections = [
  { id: "anniversary", label: "纪念日" },
  { id: "countdown", label: "倒计时" },
  { id: "span", label: "跨度" },
] as const;

type Section = (typeof sections)[number]["id"];

function sectionOf(value: string | null): Section {
  if (value === "countdown" || value === "span") {
    return value;
  }
  return "anniversary";
}

function sectionHref(section: Section) {
  return section === "anniversary" ? "/days" : `/days?section=${section}`;
}

export function DaysScreen() {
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
    <AppFrame email={session.data.email} title="日子" active="days">
      <nav className="mb-6 flex flex-wrap gap-1 rounded-full bg-zinc-100 p-1 dark:bg-zinc-950/60" aria-label="日子">
        {sections.map((item) => {
          const current = section === item.id;
          return (
            <Link
              key={item.id}
              href={sectionHref(item.id)}
              replace
              scroll={false}
              aria-current={current ? "page" : undefined}
              className={`rounded-full px-3 py-1.5 text-sm transition ${
                current
                  ? "bg-white font-medium text-zinc-950 shadow-sm dark:bg-zinc-50 dark:text-zinc-950"
                  : "text-zinc-600 hover:bg-white/70 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-50"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
      {section === "anniversary" ? <AnniversaryPanel /> : null}
      {section === "countdown" ? <CountdownPanel /> : null}
      {section === "span" ? <SpanPanel /> : null}
    </AppFrame>
  );
}
