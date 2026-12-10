"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { AppFrame } from "@/components/app-frame";
import { CountdownTimer } from "@/components/countdown-timer";
import { Stopwatch } from "@/components/stopwatch";
import { useQuery } from "@/components/use-query";

type SessionResponse = { email: string | null };

export function TimerScreen() {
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
    <AppFrame email={session.data.email} title="计时" active="timer">
      <p className="text-sm text-zinc-500">计时记在账号里。这台浏览器也留一份，刷新后接着走。</p>
      <CountdownTimer />
      <Stopwatch />
    </AppFrame>
  );
}
