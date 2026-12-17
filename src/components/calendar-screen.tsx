"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AppFrame } from "@/components/app-frame";
import { CalendarBoard } from "@/components/calendar-board";
import { useQuery } from "@/components/use-query";
import { api, errorMessage } from "@/lib/client-api";
import type { AnniversaryItem } from "@/lib/anniversaries";
import type { CountdownItem } from "@/lib/countdowns";
import type { DiaryItem } from "@/lib/diaries";
import type { GuideItem } from "@/lib/guides";
import type { SpanItem } from "@/lib/spans";
import type { Repeat, TodoItem, Urgency } from "@/lib/todos";

type SessionResponse = { email: string | null };
type TodoResponse = { todos: TodoItem[] };
type AnniversaryResponse = { today: string; anniversaries: AnniversaryItem[] };
type CountdownResponse = { countdowns: CountdownItem[] };
type SpanResponse = { spans: SpanItem[] };
type DiaryResponse = { diaries: DiaryItem[] };
type GuideResponse = { guides: GuideItem[] };

export function CalendarScreen({ embedded = false }: { embedded?: boolean }) {
  const router = useRouter();
  const session = useQuery<SessionResponse>("/api/auth/session");
  const todos = useQuery<TodoResponse>("/api/todos");
  const anniversaries = useQuery<AnniversaryResponse>("/api/anniversaries");
  const countdowns = useQuery<CountdownResponse>("/api/countdowns");
  const spans = useQuery<SpanResponse>("/api/spans");
  const diaries = useQuery<DiaryResponse>("/api/diaries");
  const guides = useQuery<GuideResponse>("/api/guides");
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    if (!embedded && session.data && !session.data.email) {
      router.push("/login");
    }
  }, [embedded, router, session.data]);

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

  const loadError =
    (!embedded && session.error && !session.data && session.error) ||
    (todos.error && !todos.data && todos.error) ||
    (anniversaries.error && !anniversaries.data && anniversaries.error) ||
    (countdowns.error && !countdowns.data && countdowns.error) ||
    (spans.error && !spans.data && spans.error) ||
    (diaries.error && !diaries.data && diaries.error) ||
    (guides.error && !guides.data && guides.error) ||
    null;
  if (loadError) {
    return <p className="text-sm text-rose-700 dark:text-rose-400">{loadError}</p>;
  }
  if (
    (!embedded && !session.data?.email) ||
    !todos.data ||
    !anniversaries.data ||
    !countdowns.data ||
    !spans.data ||
    !diaries.data ||
    !guides.data
  ) {
    return <p className="text-sm text-zinc-500">加载中…</p>;
  }

  const board = (
    <>
      {actionError ? (
        <p className="mb-4 text-sm text-rose-700 dark:text-rose-400">{actionError}</p>
      ) : null}
      <CalendarBoard
        todos={todos.data.todos}
        anniversaries={anniversaries.data.anniversaries}
        countdowns={countdowns.data.countdowns}
        spans={spans.data.spans}
        diaries={diaries.data.diaries}
        guides={guides.data.guides}
        today={anniversaries.data.today}
        onCreate={(title, dueDate, dueTime) =>
          change(() =>
            api("/api/todos", {
              method: "POST",
              body: JSON.stringify({ title, dueDate, dueTime }),
            }),
          )
        }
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
        onSchedule={(todo, schedule) =>
          change(() =>
            api(`/api/todos/${todo.id}`, {
              method: "PATCH",
              body: JSON.stringify(schedule),
            }),
          )
        }
      />
    </>
  );
  if (embedded || !session.data?.email) {
    return board;
  }
  return (
    <AppFrame email={session.data.email} title="日历" active="todos">
      {board}
    </AppFrame>
  );
}
