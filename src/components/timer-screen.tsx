"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { AppFrame } from "@/components/app-frame";
import { CountdownTimer } from "@/components/countdown-timer";
import { Stopwatch } from "@/components/stopwatch";
import { useQuery } from "@/components/use-query";

type SessionResponse = { email: string | null };

export function TimerScreen({ embedded = false }: { embedded?: boolean }) {
  const router = useRouter();
  const session = useQuery<SessionResponse>("/api/auth/session");

  useEffect(() => {
    if (!embedded && session.data && !session.data.email) {
      router.push("/login");
    }
  }, [embedded, router, session.data]);

  if (!embedded && session.error && !session.data) {
    return <p className="text-sm text-rose-700 dark:text-rose-400">{session.error}</p>;
  }
  if (!embedded && !session.data?.email) {
    return <p className="text-sm text-zinc-500">加载中…</p>;
  }

  const body = (
    <>
      <p className="text-sm text-zinc-500">计时记在账号里。这台浏览器也留一份，刷新后接着走。</p>
      <CountdownTimer />
      <Stopwatch />
    </>
  );
  if (embedded || !session.data?.email) {
    return body;
  }
  return (
    <AppFrame email={session.data.email} title="计时" active="todos">
      {body}
    </AppFrame>
  );
}
