"use client";

import { useEffect } from "react";
import { api } from "@/lib/client-api";
import { todoDue, type TodoItem } from "@/lib/todos";

const NOTIFIED_KEY = "todolist.notified";

function remember(key: string) {
  const seen = new Set(JSON.parse(sessionStorage.getItem(NOTIFIED_KEY) ?? "[]") as string[]);
  if (seen.has(key)) {
    return false;
  }
  seen.add(key);
  sessionStorage.setItem(NOTIFIED_KEY, JSON.stringify([...seen].slice(-100)));
  return true;
}

function notifyDue(todos: TodoItem[]) {
  if (typeof Notification === "undefined" || Notification.permission !== "granted") {
    return;
  }
  const now = Date.now();
  for (const todo of todos) {
    if (todo.done || !todo.dueDate || !todo.dueTime || todoDue(todo, new Date(now)) !== "overdue") {
      continue;
    }
    const [year, month, day] = todo.dueDate.split("-").map(Number);
    const [hour, minute] = todo.dueTime.split(":").map(Number);
    const due = new Date(year, month - 1, day, hour, minute, 0, 0).getTime();
    if (now - due < 0 || now - due >= 60_000) {
      continue;
    }
    const key = `${todo.id}:${todo.dueDate}:${todo.dueTime}`;
    if (!remember(key)) {
      continue;
    }
    new Notification(todo.title, { body: `${todo.dueTime} 到点了` });
  }
}

export function DueNotifier() {
  useEffect(() => {
    let cancel = false;
    async function check() {
      try {
        const payload = await api<{ todos: TodoItem[] }>("/api/todos");
        if (!cancel) {
          notifyDue(payload.todos);
        }
      } catch {
        // 未登录时不提醒。
      }
    }
    void check();
    const id = window.setInterval(() => void check(), 15000);
    return () => {
      cancel = true;
      window.clearInterval(id);
    };
  }, []);

  return null;
}
