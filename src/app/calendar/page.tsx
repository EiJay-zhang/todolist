import { Suspense } from "react";
import { connection } from "next/server";
import { AppFrame, DatabaseError, PageShell } from "@/components/app-frame";
import { CalendarBoard } from "@/components/calendar-board";
import { loadAnniversaries } from "@/lib/anniversaries";
import { formatLocalDate } from "@/lib/dates";
import { loadTodos } from "@/lib/todos";

export default function CalendarPage() {
  return (
    <PageShell>
      <Suspense fallback={<p className="text-sm text-zinc-500">加载中…</p>}>
        <CalendarHome />
      </Suspense>
    </PageShell>
  );
}

async function CalendarHome() {
  await connection();
  const today = formatLocalDate(new Date());
  const [loaded, anniversaries] = await Promise.all([
    loadTodos(),
    loadAnniversaries(today),
  ]);
  if (!loaded.ok || !anniversaries.ok) {
    return <DatabaseError />;
  }

  return (
    <AppFrame email={loaded.user.email} title="日历" active="calendar">
      <CalendarBoard
        todos={loaded.todos}
        anniversaries={anniversaries.anniversaries}
        today={today}
      />
    </AppFrame>
  );
}
