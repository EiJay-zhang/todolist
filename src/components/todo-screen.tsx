"use client";

import { useEffect, useState, useSyncExternalStore, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AppFrame } from "@/components/app-frame";
import { CalendarScreen } from "@/components/calendar-screen";
import { SectionNav } from "@/components/section-nav";
import { TimerScreen } from "@/components/timer-screen";
import { ScrollToHash } from "@/components/scroll-to-hash";
import { TodayStrip } from "@/components/today-strip";
import { TodoGroups } from "@/components/todo-group";
import { useQuery } from "@/components/use-query";
import { api, errorMessage } from "@/lib/client-api";
import { isTauriRuntime } from "@/lib/app-fetch";
import { isMobileClient } from "@/lib/runtime";
import {
  desktopNotificationPermission,
  requestDesktopNotification,
  type DesktopNotificationPermission,
} from "@/lib/desktop-native";
import { repeats, urgencies, type Repeat, type TodoItem, type Urgency } from "@/lib/todos";

type SessionResponse = { email: string | null; hasAccount: boolean };
type TodoResponse = { todos: TodoItem[] };

const fieldClass =
  "min-w-0 flex-1 rounded-xl border border-zinc-200 bg-white/90 px-3 py-2 text-sm shadow-sm outline-none transition focus:border-zinc-400 focus:ring-4 focus:ring-zinc-200/80 dark:border-zinc-800 dark:bg-zinc-950 dark:focus:ring-zinc-800";

const views = [
  { id: "list", label: "列表" },
  { id: "calendar", label: "日历" },
  { id: "timer", label: "计时" },
] as const;

type View = (typeof views)[number]["id"];

function viewOf(value: string | null): View {
  if (value === "calendar" || value === "timer") {
    return value;
  }
  return "list";
}

function viewHref(view: View) {
  return view === "list" ? "/" : `/?view=${view}`;
}

export function TodoScreen() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const view = viewOf(searchParams.get("view"));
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
    <AppFrame email={session.data.email} title="待办" active="todos">
      <SectionNav label="待办" items={views} current={view} hrefFor={viewHref} />
      {view === "calendar" ? <CalendarScreen embedded /> : null}
      {view === "timer" ? <TimerScreen embedded /> : null}
      {view === "list" ? <TodoList /> : null}
    </AppFrame>
  );
}

function TodoList() {
  const todos = useQuery<TodoResponse>("/api/todos");
  const [actionError, setActionError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [urgencyFilter, setUrgencyFilter] = useState<Urgency | "all">("all");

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
          repeat: payload.get("repeat"),
        }),
      }),
    );
    setPending(false);
    if (created) {
      form.reset();
    }
  }

  const loadError = (todos.error && !todos.data && todos.error) || null;
  if (loadError) {
    return <p className="text-sm text-rose-700 dark:text-rose-400">{loadError}</p>;
  }
  if (!todos.data) {
    return <p className="text-sm text-zinc-500">加载中…</p>;
  }

  const visible =
    urgencyFilter === "all" ? todos.data.todos : todos.data.todos.filter((todo) => todo.urgency === urgencyFilter);

  return (
    <>
      <ScrollToHash ready />
      <TodayStrip />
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
        <label htmlFor="repeat" className="sr-only">
          重复
        </label>
        <select
          id="repeat"
          name="repeat"
          defaultValue="none"
          aria-label="重复"
          className="rounded-xl border border-zinc-200 bg-white/90 px-3 py-2 text-sm shadow-sm outline-none transition focus:border-zinc-400 focus:ring-4 focus:ring-zinc-200/80 dark:border-zinc-800 dark:bg-zinc-950 dark:focus:ring-zinc-800"
        >
          {repeats.map((item) => (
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
      <div className="mt-8 flex flex-wrap gap-1" role="group" aria-label="紧急程度">
        {([{ id: "all", label: "全部" }, ...urgencies] as const).map((item) => {
          const current = urgencyFilter === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={current}
              onClick={() => setUrgencyFilter(item.id)}
              className={`rounded-full px-3 py-1 text-sm transition ${
                current
                  ? "bg-zinc-950 font-medium text-white dark:bg-zinc-50 dark:text-zinc-950"
                  : "bg-zinc-100 text-zinc-600 hover:text-zinc-950 dark:bg-zinc-950/60 dark:text-zinc-400 dark:hover:text-zinc-50"
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>
      <div className="mt-8">
        {visible.length === 0 && todos.data.todos.length > 0 ? (
          <p className="text-sm text-zinc-500">这一类没有待办。</p>
        ) : (
        <TodoGroups
          todos={visible}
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
          onRepeat={(todo, repeat: Repeat) =>
            change(() =>
              api(`/api/todos/${todo.id}`, {
                method: "PATCH",
                body: JSON.stringify({ repeat }),
              }),
            )
          }
          onClearCompleted={() => change(() => api("/api/todos/completed", { method: "DELETE" }))}
          onSchedule={(todo, schedule) =>
            change(() =>
              api(`/api/todos/${todo.id}`, {
                method: "PATCH",
                body: JSON.stringify(schedule),
              }),
            )
          }
        />
        )}
      </div>
    </>
  );
}

function useTauriRuntime() {
  return useSyncExternalStore(
    () => () => undefined,
    isTauriRuntime,
    () => false,
  );
}

function readBrowserPermission(): NotificationPermission | "missing" {
  return typeof Notification === "undefined" ? "missing" : Notification.permission;
}

function DueReminder() {
  const desktop = useTauriRuntime();
  const browserPermission = useSyncExternalStore(
    () => () => undefined,
    readBrowserPermission,
    () => "default" as const,
  );
  const [desktopPermission, setDesktopPermission] = useState<DesktopNotificationPermission | null>(
    null,
  );
  const [requested, setRequested] = useState<NotificationPermission | null>(null);

  useEffect(() => {
    if (!desktop) {
      return;
    }
    let cancel = false;
    async function refresh() {
      const permission = await desktopNotificationPermission();
      if (!cancel) {
        setDesktopPermission(permission);
      }
      return permission;
    }
    void refresh();
    const id = window.setInterval(() => {
      void refresh();
    }, 1500);
    return () => {
      cancel = true;
      window.clearInterval(id);
    };
  }, [desktop]);

  if (desktop) {
    if (desktopPermission === "granted") {
      return (
        <p className="mb-4 text-sm text-zinc-500">
          {isMobileClient()
            ? "到点前 15 分钟会用系统通知提醒。应用打开期间会继续检查到点事项。"
            : "到点前 15 分钟会用系统通知提醒。关掉窗口后应用留在菜单栏，提醒和计时还会继续。"}
        </p>
      );
    }
    if (desktopPermission === "denied") {
      return (
        <p className="mb-4 text-sm text-zinc-500">
          系统没有允许通知。到系统设置里打开「私人记事」的通知后，到点提醒才会出现。
        </p>
      );
    }
    if (desktopPermission === "default") {
      return (
        <button
          type="button"
          className="mb-4 text-sm text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-50"
          onClick={() => {
            void requestDesktopNotification().then((granted) =>
              setDesktopPermission(granted ? "granted" : "denied"),
            );
          }}
        >
          开启到点提醒
        </button>
      );
    }
    return null;
  }

  const permission = requested ?? browserPermission;
  if (permission === "missing") {
    return null;
  }
  if (permission === "granted") {
    return (
      <p className="mb-4 text-sm text-zinc-500">
        到点前 15 分钟会在这台浏览器提醒。重新打开页面时，24 小时内漏掉的也会补上。
      </p>
    );
  }
  if (permission === "denied") {
    return <p className="mb-4 text-sm text-zinc-500">浏览器没有允许提醒。过了时间的待办仍会列在「该做了」。</p>;
  }
  return (
    <button
      type="button"
      className="mb-4 text-sm text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-50"
      onClick={() => {
        void Notification.requestPermission().then((next) => setRequested(next));
      }}
    >
      开启到点提醒
    </button>
  );
}
