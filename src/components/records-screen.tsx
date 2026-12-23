"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { AppFrame } from "@/components/app-frame";
import { useQuery } from "@/components/use-query";

type SessionResponse = { email: string | null };

const links = [
  { href: "/memo", label: "备忘录", hint: "记下要做的事和攻略" },
  { href: "/notes", label: "随记", hint: "随手写，也可以放图片" },
  { href: "/diary", label: "日记", hint: "按天记下当天" },
  { href: "/days", label: "日子", hint: "纪念日、倒计时和跨度" },
  { href: "/vault", label: "账号密码", hint: "只在网站、桌面端和 App 里查看" },
] as const;

export function RecordsScreen() {
  const router = useRouter();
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
    <AppFrame email={session.data.email} title="记录" active="records">
      <ul className="space-y-2">
        {links.map((link) => (
          <li key={link.href}>
            <Link
              href={link.href}
              className="flex min-h-14 flex-col justify-center rounded-2xl border border-zinc-200/80 bg-white/80 px-4 py-3 dark:border-white/10 dark:bg-zinc-950/40"
            >
              <span className="text-sm font-medium text-zinc-950 dark:text-zinc-50">{link.label}</span>
              <span className="text-sm text-zinc-500">{link.hint}</span>
            </Link>
          </li>
        ))}
      </ul>
    </AppFrame>
  );
}
