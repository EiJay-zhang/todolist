"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { TodoGroups } from "@/components/todo-group";
import { formatDayLabel, monthCells, occursOn } from "@/lib/dates";
import type { CountdownItem } from "@/lib/countdowns";
import type { GuideItem } from "@/lib/guides";
import type { DiaryItem } from "@/lib/diaries";
import { moodLabel } from "@/lib/moods";
import type { SpanItem } from "@/lib/spans";
import { urgencyTone, type Repeat, type TodoItem, type Urgency } from "@/lib/todos";

const weekdays = ["一", "二", "三", "四", "五", "六", "日"];

export function CalendarBoard({
  todos,
  anniversaries,
  countdowns = [],
  spans = [],
  diaries = [],
  guides = [],
  today,
  onCreate,
  onToggle,
  onSave,
  onDelete,
  onUrgency,
  onRepeat,
  onSchedule,
}: {
  todos: TodoItem[];
  anniversaries: { id: string; title: string; date: string }[];
  countdowns?: CountdownItem[];
  spans?: SpanItem[];
  diaries?: DiaryItem[];
  guides?: GuideItem[];
  today: string;
  onCreate: (title: string, dueDate: string, dueTime: string | null) => Promise<boolean>;
  onToggle: (todo: TodoItem) => Promise<boolean>;
  onSave: (todo: TodoItem, title: string) => Promise<boolean>;
  onDelete: (todo: TodoItem) => Promise<boolean>;
  onUrgency: (todo: TodoItem, urgency: Urgency) => Promise<boolean>;
  onRepeat: (todo: TodoItem, repeat: Repeat) => Promise<boolean>;
  onSchedule: (todo: TodoItem, schedule: { dueDate?: string | null; dueTime?: string | null }) => Promise<boolean>;
}) {
  const [year, month] = today.split("-").map(Number);
  const [cursor, setCursor] = useState({ year, month });
  const [selected, setSelected] = useState(today);

  const cells = monthCells(cursor.year, cursor.month);
  const dayTodos = todos.filter((todo) => todo.dueDate === selected);
  const dayDiaries = diaries.filter((item) => item.date === selected);
  const dayGuides = guides.filter((item) => coversDay(item.startDate, item.endDate, selected));
  const dayAnniversaries = anniversaries.filter((item) => occursOn(item.date, selected));
  const marks = new Map<string, { open: number; urgency: Urgency }>();
  for (const todo of todos) {
    if (!todo.dueDate) {
      continue;
    }
    const current = marks.get(todo.dueDate) ?? { open: 0, urgency: "normal" as Urgency };
    if (!todo.done) {
      current.open += 1;
      if (todo.urgency === "urgent" || (todo.urgency === "high" && current.urgency !== "urgent")) {
        current.urgency = todo.urgency;
      }
    }
    marks.set(todo.dueDate, current);
  }

  function shiftMonth(delta: number) {
    setCursor((previous) => {
      const date = new Date(previous.year, previous.month - 1 + delta, 1);
      return { year: date.getFullYear(), month: date.getMonth() + 1 };
    });
  }

  return (
    <div className="space-y-8">
      <section className="space-y-4" aria-label="日历">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold tracking-tight">
            {cursor.year}年{cursor.month}月
          </h2>
          <div className="flex gap-2">
            <button type="button" onClick={() => shiftMonth(-1)} className={navButton}>
              上个月
            </button>
            <button type="button" onClick={() => shiftMonth(1)} className={navButton}>
              下个月
            </button>
          </div>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-zinc-500">
          {weekdays.map((day) => (
            <div key={day}>{day}</div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {cells.map((cell) => {
            const mark = marks.get(cell.iso);
            const hasAnniversary = anniversaries.some((item) => occursOn(item.date, cell.iso));
            const hasCountdown = countdowns.some((item) => item.date === cell.iso);
            const hasSpan = spans.some((item) => item.startDate <= cell.iso && cell.iso <= item.endDate);
            const hasDiary = diaries.some((item) => item.date === cell.iso);
            const hasGuide = guides.some((item) => coversDay(item.startDate, item.endDate, cell.iso));
            const isSelected = cell.iso === selected;
            const isToday = cell.iso === today;
            return (
              <button
                key={cell.iso}
                type="button"
                onClick={() => setSelected(cell.iso)}
                aria-pressed={isSelected}
                aria-label={formatDayLabel(cell.iso)}
                className={`flex min-h-12 flex-col items-center justify-center rounded-2xl px-0.5 py-1 text-sm transition ${
                  isSelected
                    ? "bg-zinc-950 text-white dark:bg-zinc-50 dark:text-zinc-950"
                    : isToday
                      ? "border border-zinc-950 dark:border-zinc-50"
                      : "hover:bg-zinc-200 dark:hover:bg-zinc-800"
                } ${cell.inMonth ? "" : "text-zinc-400"}`}
              >
                <span>{Number(cell.iso.slice(8))}</span>
                <span className="mt-0.5 flex min-h-1 max-w-full flex-wrap justify-center gap-0.5">
                  {mark ? (
                    <span
                      className={`size-1 rounded-full ${
                        isSelected
                          ? mark.open > 0
                            ? "bg-white dark:bg-zinc-950"
                            : "bg-white/70"
                          : mark.open > 0
                            ? urgencyTone[mark.urgency].dot
                            : "bg-zinc-400"
                      }`}
                    />
                  ) : null}
                  {hasAnniversary ? (
                    <span
                      className={`size-1 rounded-full ${
                        isSelected ? "bg-amber-200 dark:bg-amber-700" : "bg-amber-500"
                      }`}
                    />
                  ) : null}
                  {hasCountdown ? (
                    <span className={`size-1 rounded-full ${isSelected ? "bg-sky-200" : "bg-sky-500"}`} />
                  ) : null}
                  {hasSpan ? (
                    <span className={`size-1 rounded-full ${isSelected ? "bg-violet-200" : "bg-violet-500"}`} />
                  ) : null}
                  {hasDiary ? (
                    <span className={`size-1 rounded-full ${isSelected ? "bg-emerald-200" : "bg-emerald-500"}`} />
                  ) : null}
                  {hasGuide ? (
                    <span className={`size-1 rounded-full ${isSelected ? "bg-orange-200" : "bg-orange-500"}`} />
                  ) : null}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-sm font-medium">{formatDayLabel(selected)}</h2>
        <form
          onSubmit={(event) => void submitDayTodo(event, selected, onCreate)}
          className="flex flex-wrap gap-2"
        >
          <label htmlFor="calendar-title" className="sr-only">
            这一天的待办
          </label>
          <input
            id="calendar-title"
            name="title"
            required
            maxLength={200}
            placeholder="这一天要做的事"
            className="min-w-0 flex-1 rounded-xl border border-zinc-200 bg-white/90 px-3 py-2 text-sm shadow-sm outline-none transition focus:border-zinc-400 focus:ring-4 focus:ring-zinc-200/80 dark:border-zinc-800 dark:bg-zinc-950 dark:focus:ring-zinc-800"
          />
          <label htmlFor="calendar-time" className="sr-only">
            时间
          </label>
          <input
            id="calendar-time"
            name="dueTime"
            type="time"
            aria-label="时间"
            className="rounded-xl border border-zinc-200 bg-white/90 px-3 py-2 text-sm shadow-sm outline-none transition focus:border-zinc-400 focus:ring-4 focus:ring-zinc-200/80 dark:border-zinc-800 dark:bg-zinc-950 dark:focus:ring-zinc-800"
          />
          <button
            type="submit"
            className="rounded-xl bg-zinc-950 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-zinc-800 dark:bg-zinc-50 dark:text-zinc-950 dark:hover:bg-white"
          >
            添加
          </button>
        </form>
        {dayAnniversaries.length > 0 ? (
          <ul className="space-y-1 text-sm">
            {dayAnniversaries.map((item) => (
              <li key={item.id}>纪念日 · {item.title}</li>
            ))}
          </ul>
        ) : null}
        {countdowns.some((item) => item.date === selected) ? (
          <ul className="space-y-1 text-sm">
            {countdowns
              .filter((item) => item.date === selected)
              .map((item) => (
                <li key={item.id}>
                  倒计时 · {item.title} · {item.label}
                </li>
              ))}
          </ul>
        ) : null}
        {spans.some((item) => item.startDate <= selected && selected <= item.endDate) ? (
          <ul className="space-y-1 text-sm">
            {spans
              .filter((item) => item.startDate <= selected && selected <= item.endDate)
              .map((item) => (
                <li key={item.id}>
                  跨度 · {item.title} · {item.label}
                </li>
              ))}
          </ul>
        ) : null}
        {dayGuides.length > 0 ? (
          <ul className="space-y-1 text-sm">
            {dayGuides.map((item) => (
              <li key={item.id}>
                <Link href={`/memo?section=guide#item-${item.id}`} className="hover:text-zinc-950 dark:hover:text-zinc-50">
                  攻略 · {item.title}
                </Link>
              </li>
            ))}
          </ul>
        ) : null}
        {dayDiaries.length > 0 ? (
          <ul className="space-y-1 text-sm">
            {dayDiaries.map((item) => (
              <li key={item.id}>
                <Link href={`/diary?date=${item.date}#item-${item.id}`} className="hover:text-zinc-950 dark:hover:text-zinc-50">
                  日记 · {moodLabel(item.mood)}
                  {item.body ? ` · ${item.body.replace(/\s+/g, " ").slice(0, 42)}` : ""}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm">
            <Link href={`/diary?date=${selected}`} className="text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-50">
              写下这一天
            </Link>
          </p>
        )}
        {dayTodos.length === 0 ? (
          <p className="text-sm text-zinc-500">这一天没有待办。</p>
        ) : (
          <TodoGroups
            todos={dayTodos}
            onToggle={onToggle}
            onSave={onSave}
            onDelete={onDelete}
            onUrgency={onUrgency}
            onRepeat={onRepeat}
            onSchedule={onSchedule}
          />
        )}
      </section>
    </div>
  );
}

async function submitDayTodo(
  event: FormEvent<HTMLFormElement>,
  dueDate: string,
  onCreate: (title: string, dueDate: string, dueTime: string | null) => Promise<boolean>,
) {
  event.preventDefault();
  const form = event.currentTarget;
  const payload = new FormData(form);
  const title = String(payload.get("title") ?? "");
  const dueTime = String(payload.get("dueTime") ?? "");
  const created = await onCreate(title, dueDate, dueTime || null);
  if (created) {
    form.reset();
  }
}

function coversDay(start: string | null, end: string | null, iso: string) {
  if (!start) {
    return false;
  }
  return start <= iso && iso <= (end ?? start);
}

const navButton =
  "rounded-full border border-zinc-200 bg-white/80 px-3 py-1 text-sm text-zinc-700 shadow-sm transition hover:bg-white dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300";
