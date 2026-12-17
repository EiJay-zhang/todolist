"use client";

import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AnniversaryPanel } from "@/components/anniversary-screen";
import { AppFrame } from "@/components/app-frame";
import { CountdownPanel } from "@/components/countdown-screen";
import { SectionNav } from "@/components/section-nav";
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
      <SectionNav label="日子" items={sections} current={section} hrefFor={sectionHref} />
      {section === "anniversary" ? <AnniversaryPanel /> : null}
      {section === "countdown" ? <CountdownPanel /> : null}
      {section === "span" ? <SpanPanel /> : null}
    </AppFrame>
  );
}
