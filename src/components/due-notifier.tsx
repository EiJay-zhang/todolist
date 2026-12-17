"use client";

import { useEffect } from "react";
import { api } from "@/lib/client-api";
import { formatLocalDate } from "@/lib/dates";
import { collectNotices, type Notice } from "@/lib/reminders";
import type { AnniversaryItem } from "@/lib/anniversaries";
import type { CountdownItem } from "@/lib/countdowns";
import type { TodoItem } from "@/lib/todos";

const NOTIFIED_KEY = "todolist.notified.v2";

function loadSeen() {
  try {
    const raw = JSON.parse(localStorage.getItem(NOTIFIED_KEY) ?? "[]") as unknown;
    if (!Array.isArray(raw)) {
      return new Set<string>();
    }
    return new Set(raw.filter((item): item is string => typeof item === "string"));
  } catch {
    return new Set<string>();
  }
}

function saveSeen(seen: Set<string>) {
  localStorage.setItem(NOTIFIED_KEY, JSON.stringify([...seen].slice(-200)));
}

function showNotices(notices: Notice[]) {
  if (typeof Notification === "undefined" || Notification.permission !== "granted" || notices.length === 0) {
    return;
  }
  const seen = loadSeen();
  for (const notice of notices) {
    seen.add(notice.key);
  }
  saveSeen(seen);
  const visible = notices.slice(0, 3);
  for (const notice of visible) {
    new Notification(notice.title, { body: notice.body });
  }
  if (notices.length > visible.length) {
    new Notification("还有提醒", { body: `另外 ${notices.length - visible.length} 条` });
  }
}

export function DueNotifier() {
  useEffect(() => {
    let cancel = false;
    async function check() {
      try {
        const [todos, anniversaries, countdowns] = await Promise.all([
          api<{ todos: TodoItem[] }>("/api/todos"),
          api<{ anniversaries: AnniversaryItem[] }>("/api/anniversaries"),
          api<{ countdowns: CountdownItem[] }>("/api/countdowns"),
        ]);
        if (cancel) {
          return;
        }
        const now = Date.now();
        showNotices(
          collectNotices({
            now,
            today: formatLocalDate(new Date(now)),
            todos: todos.todos,
            anniversaries: anniversaries.anniversaries,
            countdowns: countdowns.countdowns,
            seen: loadSeen(),
          }),
        );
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
