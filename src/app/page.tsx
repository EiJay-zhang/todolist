import { Suspense } from "react";
import { connection } from "next/server";
import { checkDatabase } from "@/lib/db-health";

export default function Home() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-6 py-16">
      <main className="w-full max-w-lg space-y-8">
        <div className="space-y-3">
          <p className="text-sm font-medium tracking-wide text-zinc-500 uppercase">
            Self-hosted
          </p>
          <h1 className="text-4xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
            ToDoList
          </h1>
          <p className="text-base leading-7 text-zinc-600 dark:text-zinc-400">
            Personal todo app scaffold. Auth and CRUD land in a follow-up; this
            page only proves the Next.js app boots.
          </p>
        </div>

        <section
          aria-label="Health"
          className="space-y-3 border-t border-zinc-200 pt-6 dark:border-zinc-800"
        >
          <h2 className="text-sm font-medium text-zinc-950 dark:text-zinc-50">
            Status
          </h2>
          <ul className="space-y-2 text-sm text-zinc-700 dark:text-zinc-300">
            <li className="flex items-center justify-between gap-4">
              <span>App</span>
              <span className="font-mono text-emerald-700 dark:text-emerald-400">
                ok
              </span>
            </li>
            <li className="flex items-center justify-between gap-4">
              <span>Database</span>
              <Suspense
                fallback={
                  <span className="font-mono text-zinc-400">checking…</span>
                }
              >
                <DatabaseStatus />
              </Suspense>
            </li>
          </ul>
        </section>
      </main>
    </div>
  );
}

async function DatabaseStatus() {
  await connection();
  const health = await checkDatabase();

  if (health.status === "ok") {
    return (
      <span className="font-mono text-emerald-700 dark:text-emerald-400">
        ok ({health.latencyMs}ms)
      </span>
    );
  }

  if (health.status === "skipped") {
    return (
      <span
        className="max-w-[16rem] truncate text-right font-mono text-amber-700 dark:text-amber-400"
        title={health.message}
      >
        skipped
      </span>
    );
  }

  return (
    <span
      className="max-w-[16rem] truncate text-right font-mono text-rose-700 dark:text-rose-400"
      title={health.message}
    >
      error
    </span>
  );
}
