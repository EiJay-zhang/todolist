import { Suspense } from "react";
import { connection } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { logout } from "@/app/actions/auth";
import { createTodo, toggleTodo } from "@/app/actions/todos";
import { DeleteTodoButton, TodoTitle } from "@/components/todo-row";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export default function Home() {
  return (
    <div className="flex flex-1 flex-col items-center px-6 py-16">
      <main className="w-full max-w-lg">
        <Suspense fallback={<p className="text-sm text-zinc-500">加载中…</p>}>
          <TodoHome />
        </Suspense>
      </main>
    </div>
  );
}

async function TodoHome() {
  await connection();
  const loaded = await loadTodos();
  if (!loaded.ok) {
    return (
      <p className="text-sm text-rose-700 dark:text-rose-400">
        暂时连不上数据库。先启动 Postgres，并确认 DATABASE_URL。
      </p>
    );
  }

  const { user, todos } = loaded;

  const open = todos.filter((todo) => !todo.done);
  const done = todos.filter((todo) => todo.done);

  return (
    <div className="space-y-8">
      <header className="flex items-start justify-between gap-4">
        <div className="space-y-2">
          <p className="text-sm font-medium tracking-wide text-zinc-500 uppercase">
            Self-hosted
          </p>
          <h1 className="text-4xl font-semibold tracking-tight">待办</h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">{user.email}</p>
        </div>
        <form action={logout}>
          <button
            type="submit"
            className="text-sm text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-50"
          >
            退出
          </button>
        </form>
      </header>

      <form action={createTodo} className="flex gap-2">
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
        <button
          type="submit"
          className="rounded-lg bg-zinc-950 px-4 py-2 text-sm font-medium text-white dark:bg-zinc-50 dark:text-zinc-950"
        >
          添加
        </button>
      </form>

      {todos.length === 0 ? (
        <p className="text-sm text-zinc-500">还没有待办。</p>
      ) : (
        <div className="space-y-8">
          <TodoGroup title="未完成" todos={open} empty="没有未完成的待办。" />
          <TodoGroup title="已完成" todos={done} empty="还没有完成的待办。" />
        </div>
      )}
    </div>
  );
}

async function loadTodos(): Promise<
  | {
      ok: true;
      user: Awaited<ReturnType<typeof requireUser>>;
      todos: { id: string; title: string; done: boolean }[];
    }
  | { ok: false }
> {
  try {
    const user = await requireUser();
    const todos = await prisma.todo.findMany({
      where: { userId: user.id },
      orderBy: [{ done: "asc" }, { createdAt: "desc" }],
      select: { id: true, title: true, done: true },
    });
    return { ok: true, user, todos };
  } catch (error) {
    unstable_rethrow(error);
    return { ok: false };
  }
}

function TodoGroup({
  title,
  todos,
  empty,
}: {
  title: string;
  todos: { id: string; title: string; done: boolean }[];
  empty: string;
}) {
  return (
    <section className="space-y-3">
      <h2 className="text-sm font-medium text-zinc-500">
        {title}
        <span className="ml-2 font-mono">{todos.length}</span>
      </h2>
      {todos.length === 0 ? (
        <p className="text-sm text-zinc-400">{empty}</p>
      ) : (
        <ul className="divide-y divide-zinc-200 border-y border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
          {todos.map((todo) => (
            <li key={todo.id} className="flex items-center gap-3 py-3">
              <form action={toggleTodo}>
                <input type="hidden" name="id" value={todo.id} />
                <button
                  type="submit"
                  aria-label={todo.done ? "标为未完成" : "标为完成"}
                  aria-pressed={todo.done}
                  className={`flex size-5 items-center justify-center rounded border text-xs ${
                    todo.done
                      ? "border-emerald-700 bg-emerald-700 text-white"
                      : "border-zinc-300 dark:border-zinc-700"
                  }`}
                >
                  {todo.done ? "✓" : ""}
                </button>
              </form>
              <div className="min-w-0 flex-1">
                <TodoTitle id={todo.id} title={todo.title} done={todo.done} />
              </div>
              <DeleteTodoButton id={todo.id} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
