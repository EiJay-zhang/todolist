"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AppFrame } from "@/components/app-frame";
import { TodoGroups } from "@/components/todo-group";
import { useQuery } from "@/components/use-query";
import { api, errorMessage } from "@/lib/client-api";
import { urgencies, type TodoItem, type Urgency } from "@/lib/todos";

type SessionResponse = { email: string | null; hasAccount: boolean };
type TodoResponse = { todos: TodoItem[] };

const fieldClass =
  "min-w-0 flex-1 rounded-xl border border-zinc-200 bg-white/90 px-3 py-2 text-sm shadow-sm outline-none transition focus:border-zinc-400 focus:ring-4 focus:ring-zinc-200/80 dark:border-zinc-800 dark:bg-zinc-950 dark:focus:ring-zinc-800";

export function TodoScreen() {
  const router = useRouter();
  const session = useQuery<SessionResponse>("/api/auth/session");
  const todos = useQuery<TodoResponse>("/api/todos");
  const [actionError, setActionError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (session.data && !session.data.email) {
      router.push("/login");
    }
  }, [router, session.data]);

  async function change(task: () => Promise<void>) {
    setActionError(null);
    try {
      await task();
      await todos.reload();
      return true;
    } catch (caught) {
      setActionError(errorMessage(caught));
      return false;
    }
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const payload = new FormData(form);
    const dueDate = String(payload.get("dueDate") ?? "");
    const dueTime = String(payload.get("dueTime") ?? "");
    setPending(true);
    const created = await change(() =>
      api("/api/todos", {
        method: "POST",
        body: JSON.stringify({
          title: payload.get("title"),
          dueDate: dueDate || null,
          dueTime: dueTime || null,
          urgency: payload.get("urgency"),
        }),
      }),
    );
    setPending(false);
    if (created) {
      form.reset();
    }
  }

  const loadError =
    (session.error && !session.data && session.error) ||
    (todos.error && !todos.data && todos.error) ||
    null;
  if (loadError) {
    return <p className="text-sm text-rose-700 dark:text-rose-400">{loadError}</p>;
  }
  if (!session.data?.email || !todos.data) {
    return <p className="text-sm text-zinc-500">加载中…</p>;
  }

  return (
    <AppFrame email={session.data.email} title="待办" active="todos">
      <form onSubmit={(event) => void onSubmit(event)} className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <label htmlFor="title" className="sr-only">
          新待办
        </label>
        <input
          id="title"
          name="title"
          required
          maxLength={200}
          placeholder="要做的事"
          className={fieldClass}
        />
        <label htmlFor="dueDate" className="sr-only">
          日期
        </label>
        <input id="dueDate" name="dueDate" type="date" aria-label="日期" className={fieldClass} />
        <label htmlFor="dueTime" className="sr-only">
          时间
        </label>
        <input id="dueTime" name="dueTime" type="time" aria-label="时间" className={fieldClass} />
        <label htmlFor="urgency" className="sr-only">
          紧急程度
        </label>
        <select
          id="urgency"
          name="urgency"
          defaultValue="normal"
          className="rounded-xl border border-zinc-200 bg-white/90 px-3 py-2 text-sm shadow-sm outline-none transition focus:border-zinc-400 focus:ring-4 focus:ring-zinc-200/80 dark:border-zinc-800 dark:bg-zinc-950 dark:focus:ring-zinc-800"
        >
          {urgencies.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label}
            </option>
          ))}
        </select>
        <button
          type="submit"
          disabled={pending}
          className="rounded-xl bg-zinc-950 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-zinc-800 disabled:opacity-60 dark:bg-zinc-50 dark:text-zinc-950 dark:hover:bg-white"
        >
          添加
        </button>
      </form>
      <DueReminder />
      {actionError ? (
        <p className="mt-3 text-sm text-rose-700 dark:text-rose-400">{actionError}</p>
      ) : null}
      <div className="mt-8">
        <TodoGroups
          todos={todos.data.todos}
          showDate
          onToggle={(todo) =>
            change(() =>
              api(`/api/todos/${todo.id}`, {
                method: "PATCH",
                body: JSON.stringify({ done: !todo.done }),
              }),
            )
          }
          onSave={(todo, title) =>
            change(() =>
              api(`/api/todos/${todo.id}`, {
                method: "PATCH",
                body: JSON.stringify({ title }),
              }),
            )
          }
          onDelete={(todo) => change(() => api(`/api/todos/${todo.id}`, { method: "DELETE" }))}
          onUrgency={(todo, urgency: Urgency) =>
            change(() =>
              api(`/api/todos/${todo.id}`, {
                method: "PATCH",
                body: JSON.stringify({ urgency }),
              }),
            )
          }
          onSchedule={(todo, schedule) =>
            change(() =>
              api(`/api/todos/${todo.id}`, {
                method: "PATCH",
                body: JSON.stringify(schedule),
              }),
            )
          }
        />
      </div>
    </AppFrame>
  );
}

function DueReminder() {
  const [permission, setPermission] = useState<NotificationPermission | "missing">("default");

  useEffect(() => {
    setPermission(typeof Notification === "undefined" ? "missing" : Notification.permission);
  }, []);

  if (permission === "missing") {
    return null;
  }
  if (permission === "granted") {
    return <p className="mb-4 text-sm text-zinc-500">到点会在这台浏览器提醒一次。</p>;
  }
  if (permission === "denied") {
    return <p className="mb-4 text-sm text-zinc-500">浏览器没有允许提醒。过了时间的待办仍会列在「该做了」。</p>;
  }
  return (
    <button
      type="button"
      className="mb-4 text-sm text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-50"
      onClick={() => {
        void Notification.requestPermission().then((next) => setPermission(next));
      }}
    >
      开启到点提醒
    </button>
  );
}
