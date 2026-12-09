"use client";

import { toggleTodo } from "@/app/actions/todos";
import { DeleteTodoButton, TodoTitle } from "@/components/todo-row";
import type { TodoItem } from "@/lib/todos";

export function TodoGroups({
  todos,
  showDate = false,
}: {
  todos: TodoItem[];
  showDate?: boolean;
}) {
  const open = todos.filter((todo) => !todo.done);
  const done = todos.filter((todo) => todo.done);

  if (todos.length === 0) {
    return <p className="text-sm text-zinc-500">还没有待办。</p>;
  }

  return (
    <div className="space-y-8">
      <TodoGroup title="未完成" todos={open} empty="没有未完成的待办。" showDate={showDate} />
      <TodoGroup title="已完成" todos={done} empty="还没有完成的待办。" showDate={showDate} />
    </div>
  );
}

function TodoGroup({
  title,
  todos,
  empty,
  showDate,
}: {
  title: string;
  todos: TodoItem[];
  empty: string;
  showDate: boolean;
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
              {showDate && todo.dueDate ? (
                <span className="shrink-0 font-mono text-xs text-zinc-400">
                  {todo.dueDate.slice(5)}
                </span>
              ) : null}
              <DeleteTodoButton id={todo.id} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
