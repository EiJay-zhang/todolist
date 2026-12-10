"use client";

import { DeleteTodoButton, TodoTitle } from "@/components/todo-row";
import type { TodoItem } from "@/lib/todos";

export function TodoGroups({
  todos,
  showDate = false,
  onToggle,
  onSave,
  onDelete,
}: {
  todos: TodoItem[];
  showDate?: boolean;
  onToggle: (todo: TodoItem) => Promise<boolean>;
  onSave: (todo: TodoItem, title: string) => Promise<boolean>;
  onDelete: (todo: TodoItem) => Promise<boolean>;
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
      />
      <TodoGroup
        title="已完成"
        todos={done}
        empty="还没有完成的待办。"
        showDate={showDate}
        onToggle={onToggle}
        onSave={onSave}
        onDelete={onDelete}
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
}: {
  title: string;
  todos: TodoItem[];
  empty: string;
  showDate: boolean;
  onToggle: (todo: TodoItem) => Promise<boolean>;
  onSave: (todo: TodoItem, title: string) => Promise<boolean>;
  onDelete: (todo: TodoItem) => Promise<boolean>;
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
            <li key={todo.id} className="flex items-center gap-3 border-b border-zinc-200 px-3 py-3 last:border-b-0 dark:border-zinc-800">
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
              {showDate && todo.dueDate ? (
                <span className="shrink-0 font-mono text-xs text-zinc-400">
                  {todo.dueDate.slice(5)}
                </span>
              ) : null}
              <DeleteTodoButton onDelete={() => onDelete(todo)} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
