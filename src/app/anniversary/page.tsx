import { Suspense } from "react";
import { connection } from "next/server";
import { createAnniversary } from "@/app/actions/anniversaries";
import { AnniversaryRow } from "@/components/anniversary-row";
import { AppFrame, DatabaseError, PageShell } from "@/components/app-frame";
import { loadAnniversaries } from "@/lib/anniversaries";
import { formatLocalDate } from "@/lib/dates";

export default function AnniversaryPage() {
  return (
    <PageShell>
      <Suspense fallback={<p className="text-sm text-zinc-500">加载中…</p>}>
        <AnniversaryHome />
      </Suspense>
    </PageShell>
  );
}

async function AnniversaryHome() {
  await connection();
  const today = formatLocalDate(new Date());
  const loaded = await loadAnniversaries(today);
  if (!loaded.ok) {
    return <DatabaseError />;
  }

  return (
    <AppFrame email={loaded.user.email} title="纪念日" active="anniversary">
      <form action={createAnniversary} className="flex flex-col gap-2 sm:flex-row">
        <label htmlFor="anniversary-title" className="sr-only">
          名称
        </label>
        <input
          id="anniversary-title"
          name="title"
          required
          maxLength={200}
          placeholder="纪念日名称"
          className="min-w-0 flex-1 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-950"
        />
        <label htmlFor="anniversary-date" className="sr-only">
          日期
        </label>
        <input
          id="anniversary-date"
          name="date"
          type="date"
          required
          className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-950"
        />
        <button
          type="submit"
          className="rounded-lg bg-zinc-950 px-4 py-2 text-sm font-medium text-white dark:bg-zinc-50 dark:text-zinc-950"
        >
          添加
        </button>
      </form>
      {loaded.anniversaries.length === 0 ? (
        <p className="mt-8 text-sm text-zinc-500">还没有纪念日。每年都会再提醒一次。</p>
      ) : (
        <ul className="mt-8 divide-y divide-zinc-200 border-y border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
          {loaded.anniversaries.map((item) => (
            <AnniversaryRow
              key={item.id}
              id={item.id}
              title={item.title}
              date={item.date}
              label={item.label}
            />
          ))}
        </ul>
      )}
    </AppFrame>
  );
}
