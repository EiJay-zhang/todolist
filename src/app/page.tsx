import { Suspense } from "react";
import { connection } from "next/server";
import { createTodo } from "@/app/actions/todos";
import { AppFrame, DatabaseError, PageShell } from "@/components/app-frame";
import { TodoGroups } from "@/components/todo-group";
import { loadTodos } from "@/lib/todos";

export default function Home() {
  return (
    <PageShell>
      <Suspense fallback={<p className="text-sm text-zinc-500">加载中…</p>}>
        <TodoHome />
      </Suspense>
    </PageShell>
  );
}

async function TodoHome() {
  await connection();
  const loaded = await loadTodos();
  if (!loaded.ok) {
    return <DatabaseError />;
  }

  return (
    <AppFrame email={loaded.user.email} title="待办" active="todos">
      <form action={createTodo} className="flex flex-col gap-2 sm:flex-row">
        <label htmlFor="title" className="sr-only">
          新待办
        </label>
        <input
          id="title"
          name="title"
          required
          maxLength={200}
          placeholder="要做的事"
          className="min-w-0 flex-1 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-950"
        />
        <label htmlFor="dueDate" className="sr-only">
          日期
        </label>
        <input
          id="dueDate"
          name="dueDate"
          type="date"
          className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-950"
        />
        <button
          type="submit"
          className="rounded-lg bg-zinc-950 px-4 py-2 text-sm font-medium text-white dark:bg-zinc-50 dark:text-zinc-950"
        >
          添加
        </button>
      </form>
      <div className="mt-8">
        <TodoGroups todos={loaded.todos} showDate />
      </div>
    </AppFrame>
  );
}
