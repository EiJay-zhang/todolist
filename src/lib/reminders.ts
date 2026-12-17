import { occursOn } from "@/lib/dates";
import type { TodoItem } from "@/lib/todos";

export const LEAD_MS = 15 * 60 * 1000;
export const CATCHUP_MS = 24 * 60 * 60 * 1000;

export type Notice = { key: string; title: string; body: string };

export function todoDueAt(todo: { dueDate: string | null; dueTime: string | null }) {
  if (!todo.dueDate || !todo.dueTime) {
    return null;
  }
  const [year, month, day] = todo.dueDate.split("-").map(Number);
  const [hour, minute] = todo.dueTime.split(":").map(Number);
  if ([year, month, day, hour, minute].some((part) => Number.isNaN(part))) {
    return null;
  }
  return new Date(year, month - 1, day, hour, minute, 0, 0).getTime();
}

function todoNotice(todo: TodoItem, now: number, seen: Set<string>): Notice | null {
  if (todo.done) {
    return null;
  }
  const due = todoDueAt(todo);
  if (due == null || !todo.dueDate || !todo.dueTime) {
    return null;
  }
  const key = `todo:${todo.id}:${todo.dueDate}:${todo.dueTime}`;
  if (seen.has(key)) {
    return null;
  }
  const delta = due - now;
  if (delta > 0 && delta <= LEAD_MS) {
    return { key, title: todo.title, body: `${todo.dueTime} 还有不到 15 分钟` };
  }
  if (delta <= 0 && now - due <= CATCHUP_MS) {
    return { key, title: todo.title, body: `${todo.dueTime} 到点了` };
  }
  return null;
}

export function collectNotices(input: {
  now: number;
  today: string;
  todos: TodoItem[];
  anniversaries: { id: string; title: string; date: string }[];
  countdowns: { id: string; title: string; date: string }[];
  seen: Set<string>;
}): Notice[] {
  const notices: Notice[] = [];
  for (const todo of input.todos) {
    const notice = todoNotice(todo, input.now, input.seen);
    if (notice) {
      notices.push(notice);
    }
  }
  for (const item of input.anniversaries) {
    if (!occursOn(item.date, input.today)) {
      continue;
    }
    const key = `anniversary:${item.id}:${input.today}`;
    if (!input.seen.has(key)) {
      notices.push({ key, title: item.title, body: "就是今天" });
    }
  }
  for (const item of input.countdowns) {
    if (item.date !== input.today) {
      continue;
    }
    const key = `countdown:${item.id}:${input.today}`;
    if (!input.seen.has(key)) {
      notices.push({ key, title: item.title, body: "就是今天" });
    }
  }
  return notices;
}
