"use client";

import { DeleteTodoButton, TodoTitle, UrgencySelect } from "@/components/todo-row";
import { urgencyTone, type TodoItem, type Urgency } from "@/lib/todos";

const whenClass =
  "shrink-0 rounded-xl border border-zinc-200 bg-white/90 px-2 py-1 text-xs text-zinc-700 shadow-sm outline-none disabled:opacity-50 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200";

export function TodoGroups({
  todos,
  showDate = false,
  onToggle,
  onSave,
  onDelete,
  onUrgency,
  onSchedule,
}: {
  todos: TodoItem[];
  showDate?: boolean;
  onToggle: (todo: TodoItem) => Promise<boolean>;
  onSave: (todo: TodoItem, title: string) => Promise<boolean>;
  onDelete: (todo: TodoItem) => Promise<boolean>;
  onUrgency: (todo: TodoItem, urgency: Urgency) => Promise<boolean>;
  onSchedule: (todo: TodoItem, schedule: { dueDate?: string | null; dueTime?: string | null }) => Promise<boolean>;
}) {
  const open = todos.filter((todo) => !todo.done);
  const done = todos.filter((todo) => todo.done);

  if (todos.length === 0) {
    return <p className="text-sm text-zinc-500">还没有待办。</p>;
  }

  return (
    <div className="space-y-8">
      <TodoGroup
        title="未完成"
        todos={open}
        empty="没有未完成的待办。"
        showDate={showDate}
        onToggle={onToggle}
        onSave={onSave}
        onDelete={onDelete}
        onUrgency={onUrgency}
        onSchedule={onSchedule}
      />
      <TodoGroup
        title="已完成"
        todos={done}
        empty="还没有完成的待办。"
        showDate={showDate}
        onToggle={onToggle}
        onSave={onSave}
        onDelete={onDelete}
        onUrgency={onUrgency}
        onSchedule={onSchedule}
      />
    </div>
  );
}

function TodoGroup({
  title,
  todos,
  empty,
  showDate,
  onToggle,
  onSave,
  onDelete,
  onUrgency,
  onSchedule,
}: {
  title: string;
  todos: TodoItem[];
  empty: string;
  showDate: boolean;
  onToggle: (todo: TodoItem) => Promise<boolean>;
  onSave: (todo: TodoItem, title: string) => Promise<boolean>;
  onDelete: (todo: TodoItem) => Promise<boolean>;
  onUrgency: (todo: TodoItem, urgency: Urgency) => Promise<boolean>;
  onSchedule: (todo: TodoItem, schedule: { dueDate?: string | null; dueTime?: string | null }) => Promise<boolean>;
}) {
  return (
    <section className="space-y-3">
      <h2 className="flex items-center gap-2 text-sm font-medium text-zinc-500">
        {title}
        <span className="rounded-full bg-zinc-100 px-2 py-0.5 font-mono text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
          {todos.length}
        </span>
      </h2>
      {todos.length === 0 ? (
        <p className="text-sm text-zinc-400">{empty}</p>
      ) : (
        <ul className="overflow-hidden rounded-2xl border border-zinc-200 bg-white/60 dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-950/40">
          {todos.map((todo) => (
            <li
              key={todo.id}
              className={`flex flex-wrap items-center gap-3 border-b border-l-4 border-zinc-200 px-3 py-3 last:border-b-0 dark:border-zinc-800 ${
                todo.done ? urgencyTone[todo.urgency].edge : urgencyTone[todo.urgency].row
              }`}
            >
              <button
                type="button"
                onClick={() => void onToggle(todo)}
                aria-label={todo.done ? "标为未完成" : "标为完成"}
                aria-pressed={todo.done}
                className={`flex size-5 items-center justify-center rounded-full border text-xs ${
                  todo.done
                    ? "border-emerald-700 bg-emerald-700 text-white"
                    : "border-zinc-300 bg-white dark:border-zinc-700 dark:bg-zinc-950"
                }`}
              >
                {todo.done ? "✓" : ""}
              </button>
              <div className="min-w-0 flex-1">
                <TodoTitle
                  title={todo.title}
                  done={todo.done}
                  onSave={(title) => onSave(todo, title)}
                />
              </div>
              <UrgencySelect value={todo.urgency} onChange={(urgency) => void onUrgency(todo, urgency)} />
              {showDate ? (
                <input
                  type="date"
                  aria-label="日期"
                  value={todo.dueDate ?? ""}
                  onChange={(event) => {
                    const dueDate = event.target.value || null;
                    void onSchedule(todo, { dueDate, dueTime: dueDate ? todo.dueTime : null });
                  }}
                  className={whenClass}
                />
              ) : null}
              <input
                type="time"
                aria-label="时间"
                value={todo.dueTime ?? ""}
                disabled={showDate && !todo.dueDate}
                onChange={(event) => {
                  void onSchedule(todo, {
                    dueDate: todo.dueDate,
                    dueTime: event.target.value || null,
                  });
                }}
                className={whenClass}
              />
              <DeleteTodoButton onDelete={() => onDelete(todo)} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
