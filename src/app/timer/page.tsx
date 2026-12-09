import { Suspense } from "react";
import { connection } from "next/server";
import { AppFrame, DatabaseError, PageShell } from "@/components/app-frame";
import { CountdownTimer } from "@/components/countdown-timer";
import { Stopwatch } from "@/components/stopwatch";
import { loadSignedInUser } from "@/lib/auth";

export default function TimerPage() {
  return (
    <PageShell>
      <Suspense fallback={<p className="text-sm text-zinc-500">加载中…</p>}>
        <TimerHome />
      </Suspense>
    </PageShell>
  );
}

async function TimerHome() {
  await connection();
  const signedIn = await loadSignedInUser();
  if (!signedIn.ok) {
    return <DatabaseError />;
  }

  return (
    <AppFrame email={signedIn.user.email} title="计时" active="timer">
      <p className="text-sm text-zinc-500">计时保存在这台浏览器里，刷新后会接着走。</p>
      <CountdownTimer />
      <Stopwatch />
    </AppFrame>
  );
}
