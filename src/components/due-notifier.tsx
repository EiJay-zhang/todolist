"use client";

import { useEffect } from "react";
import { api } from "@/lib/client-api";
import { formatLocalDate } from "@/lib/dates";
import { isTauriRuntime } from "@/lib/app-fetch";
import { notifyDesktop } from "@/lib/desktop-native";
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

async function showNotices(notices: Notice[]) {
  if (notices.length === 0) {
    return;
  }
  const desktop = isTauriRuntime();
  if (!desktop && (typeof Notification === "undefined" || Notification.permission !== "granted")) {
    return;
  }
  const visible = notices.slice(0, 3);
  const extra = notices.length > visible.length ? `另外 ${notices.length - visible.length} 条` : "";
  if (desktop) {
    const first = visible[0];
    if (!first) {
      return;
    }
    const sent = await notifyDesktop(first.title, first.body);
    if (!sent) {
      return;
    }
    for (const notice of visible.slice(1)) {
      await notifyDesktop(notice.title, notice.body);
    }
    if (extra) {
      await notifyDesktop("还有提醒", extra);
    }
  } else {
    for (const notice of visible) {
      new Notification(notice.title, { body: notice.body });
    }
    if (extra) {
      new Notification("还有提醒", { body: extra });
    }
  }
  const seen = loadSeen();
  for (const notice of notices) {
    seen.add(notice.key);
  }
  saveSeen(seen);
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
        await showNotices(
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
