"use client";

import { useEffect, useState } from "react";
import { DeleteTodoButton, RepeatSelect, TodoTitle, UrgencySelect } from "@/components/todo-row";
import { todoDue, urgencyTone, type Repeat, type TodoItem, type Urgency } from "@/lib/todos";

const whenClass =
  "shrink-0 rounded-xl border border-zinc-200 bg-white/90 px-2 py-1 text-xs text-zinc-700 shadow-sm outline-none disabled:opacity-50 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200";

export function TodoGroups({
  todos,
  showDate = false,
  onToggle,
  onSave,
  onDelete,
  onUrgency,
  onRepeat,
  onSchedule,
  onClearCompleted,
}: {
  todos: TodoItem[];
  showDate?: boolean;
  onToggle: (todo: TodoItem) => Promise<boolean>;
  onSave: (todo: TodoItem, title: string) => Promise<boolean>;
  onDelete: (todo: TodoItem) => Promise<boolean>;
  onUrgency: (todo: TodoItem, urgency: Urgency) => Promise<boolean>;
  onRepeat: (todo: TodoItem, repeat: Repeat) => Promise<boolean>;
  onSchedule: (todo: TodoItem, schedule: { dueDate?: string | null; dueTime?: string | null }) => Promise<boolean>;
  onClearCompleted?: () => Promise<boolean>;
}) {
  const now = useNow();
  const open = todos.filter((todo) => !todo.done);
  const overdue = open.filter((todo) => todoDue(todo, now) === "overdue");
  const waiting = open.filter((todo) => todoDue(todo, now) !== "overdue");
  const done = todos.filter((todo) => todo.done);

  if (todos.length === 0) {
    return <p className="text-sm text-zinc-500">还没有待办。</p>;
  }

  return (
    <div className="space-y-8">
      {overdue.length > 0 ? (
        <TodoGroup
          title="该做了"
          todos={overdue}
          empty=""
          showDate={showDate}
          onToggle={onToggle}
          onSave={onSave}
          onDelete={onDelete}
          onUrgency={onUrgency}
          onRepeat={onRepeat}
          onSchedule={onSchedule}
        />
      ) : null}
      <TodoGroup
        title="未完成"
        todos={waiting}
        empty="没有未完成的待办。"
        showDate={showDate}
        onToggle={onToggle}
        onSave={onSave}
        onDelete={onDelete}
        onUrgency={onUrgency}
        onRepeat={onRepeat}
        onSchedule={onSchedule}
      />
      <TodoGroup
        title="已完成"
        todos={done}
        empty="还没有完成的待办。"
        showDate={showDate}
        collapsible
        onClear={onClearCompleted}
        onToggle={onToggle}
        onSave={onSave}
        onDelete={onDelete}
        onUrgency={onUrgency}
        onRepeat={onRepeat}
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
  collapsible = false,
  onClear,
  onToggle,
  onSave,
  onDelete,
  onUrgency,
  onRepeat,
  onSchedule,
}: {
  title: string;
  todos: TodoItem[];
  empty: string;
  showDate: boolean;
  collapsible?: boolean;
  onClear?: () => Promise<boolean>;
  onToggle: (todo: TodoItem) => Promise<boolean>;
  onSave: (todo: TodoItem, title: string) => Promise<boolean>;
  onDelete: (todo: TodoItem) => Promise<boolean>;
  onUrgency: (todo: TodoItem, urgency: Urgency) => Promise<boolean>;
  onRepeat: (todo: TodoItem, repeat: Repeat) => Promise<boolean>;
  onSchedule: (todo: TodoItem, schedule: { dueDate?: string | null; dueTime?: string | null }) => Promise<boolean>;
}) {
  const [open, setOpen] = useState(!collapsible);
  const showList = !collapsible || open || todos.length === 0;
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-sm font-medium text-zinc-500">
          {title}
          <span className="rounded-full bg-zinc-100 px-2 py-0.5 font-mono text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
            {todos.length}
          </span>
        </h2>
        {todos.length > 0 ? (
          <div className="flex gap-3 text-sm text-zinc-500">
            {onClear ? (
              <button
                type="button"
                onClick={() => {
                  if (window.confirm("清除全部已完成的待办？")) {
                    void onClear();
                  }
                }}
              >
                清除
              </button>
            ) : null}
            {collapsible ? (
              <button type="button" onClick={() => setOpen((current) => !current)}>
                {open ? "收起" : "展开"}
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
      {todos.length === 0 ? (
        <p className="text-sm text-zinc-400">{empty}</p>
      ) : showList ? (
        <ul className="overflow-hidden rounded-2xl border border-zinc-200 bg-white/60 dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-950/40">
          {todos.map((todo) => (
            <li
              key={todo.id}
              id={`item-${todo.id}`}
              className={`flex items-start gap-3 border-b border-l-4 border-zinc-200 px-3 py-3 last:border-b-0 dark:border-zinc-800 ${
                todo.done ? urgencyTone[todo.urgency].edge : urgencyTone[todo.urgency].row
              }`}
            >
              <button
                type="button"
                onClick={() => void onToggle(todo)}
                aria-label={todo.done ? "标为未完成" : "标为完成"}
                aria-pressed={todo.done}
                className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border text-xs ${
                  todo.done
                    ? "border-emerald-700 bg-emerald-700 text-white"
                    : "border-zinc-300 bg-white dark:border-zinc-700 dark:bg-zinc-950"
                }`}
              >
                {todo.done ? "✓" : ""}
              </button>
              <div className="min-w-0 flex-1 space-y-2">
                <TodoTitle
                  title={todo.title}
                  done={todo.done}
                  onSave={(title) => onSave(todo, title)}
                />
                <div className="flex flex-wrap items-center gap-2">
                  <UrgencySelect value={todo.urgency} onChange={(urgency) => void onUrgency(todo, urgency)} />
                  <RepeatSelect value={todo.repeat} onChange={(repeat) => void onRepeat(todo, repeat)} />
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
                  {!todo.done && todo.repeat !== "none" ? (
                    <button
                      type="button"
                      onClick={() => void onRepeat(todo, "none")}
                      className="text-xs text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-50"
                    >
                      结束重复
                    </button>
                  ) : null}
                </div>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 15000);
    return () => window.clearInterval(id);
  }, []);
  return now;
}
