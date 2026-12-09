"use client";

import { useEffect, useState } from "react";
import { useStoredJson } from "@/components/use-stored-json";

const STORAGE_KEY = "todolist.stopwatch.v1";

type Status = "idle" | "running" | "paused";

type StopwatchState = {
  elapsedMs: number;
  runningSince: number | null;
  status: Status;
  laps: number[];
};

const initialState: StopwatchState = {
  elapsedMs: 0,
  runningSince: null,
  status: "idle",
  laps: [],
};

function formatClock(ms: number) {
  const total = Math.max(0, Math.floor(ms));
  const centiseconds = Math.floor((total % 1000) / 10);
  const seconds = Math.floor(total / 1000) % 60;
  const minutes = Math.floor(total / 60000) % 60;
  const hours = Math.floor(total / 3600000);
  const clock = [hours, minutes, seconds]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
  return `${clock}.${String(centiseconds).padStart(2, "0")}`;
}

function parseState(raw: string): StopwatchState | null {
  const parsed = JSON.parse(raw) as Partial<StopwatchState>;
  const status = parsed.status;
  if (status !== "idle" && status !== "running" && status !== "paused") {
    return null;
  }

  const runningSince =
    typeof parsed.runningSince === "number" ? parsed.runningSince : null;
  return {
    elapsedMs:
      typeof parsed.elapsedMs === "number" && parsed.elapsedMs > 0
        ? parsed.elapsedMs
        : 0,
    runningSince,
    status: status === "running" && runningSince === null ? "paused" : status,
    laps: Array.isArray(parsed.laps)
      ? parsed.laps.filter((lap) => typeof lap === "number" && lap >= 0).slice(0, 20)
      : [],
  };
}

function currentMs(state: StopwatchState, now: number | null) {
  if (state.status === "running" && state.runningSince !== null && now !== null) {
    return state.elapsedMs + (now - state.runningSince);
  }
  return state.elapsedMs;
}

export function Stopwatch() {
  const [state, setState] = useStoredJson(STORAGE_KEY, initialState, parseState);
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    if (state.status !== "running") {
      return;
    }

    let interval = 0;
    const timeout = window.setTimeout(() => {
      setNow(Date.now());
      interval = window.setInterval(() => setNow(Date.now()), 100);
    }, 0);

    return () => {
      window.clearTimeout(timeout);
      window.clearInterval(interval);
    };
  }, [state.status, state.runningSince]);

  function start() {
    setNow(Date.now());
    setState({ ...state, status: "running", runningSince: Date.now() });
  }

  function pause() {
    setState({
      ...state,
      status: "paused",
      elapsedMs: currentMs(state, Date.now()),
      runningSince: null,
    });
  }

  function lap() {
    const mark = currentMs(state, Date.now());
    setState({ ...state, laps: [mark, ...state.laps].slice(0, 20) });
  }

  function reset() {
    setNow(null);
    setState(initialState);
  }

  return (
    <section
      className="space-y-4 border-t border-zinc-200 pt-8 dark:border-zinc-800"
      aria-label="正计时"
    >
      <div className="space-y-1">
        <h2 className="text-sm font-medium">正计时</h2>
        <p className="text-sm text-zinc-500">从零开始累计用时，可以记一圈。</p>
      </div>
      <p className="font-mono text-5xl tracking-tight tabular-nums">
        {formatClock(currentMs(state, now))}
      </p>
      <div className="flex gap-2">
        {state.status === "running" ? (
          <button type="button" onClick={pause} className={primaryButton}>
            暂停
          </button>
        ) : (
          <button type="button" onClick={start} className={primaryButton}>
            {state.status === "paused" ? "继续" : "开始"}
          </button>
        )}
        <button
          type="button"
          onClick={lap}
          disabled={state.status !== "running"}
          className={secondaryButton}
        >
          计次
        </button>
        <button type="button" onClick={reset} className={secondaryButton}>
          重置
        </button>
      </div>
      {state.laps.length > 0 ? (
        <ol className="divide-y divide-zinc-200 border-y border-zinc-200 text-sm dark:divide-zinc-800 dark:border-zinc-800">
          {state.laps.map((mark, index) => {
            const previous = state.laps[index + 1] ?? 0;
            return (
              <li key={`${mark}-${index}`} className="flex justify-between py-2 font-mono">
                <span className="text-zinc-500">
                  {String(state.laps.length - index).padStart(2, "0")}
                </span>
                <span>{formatClock(mark - previous)}</span>
                <span className="text-zinc-500">{formatClock(mark)}</span>
              </li>
            );
          })}
        </ol>
      ) : null}
    </section>
  );
}

const primaryButton =
  "rounded-lg bg-zinc-950 px-4 py-2 text-sm font-medium text-white disabled:opacity-40 dark:bg-zinc-50 dark:text-zinc-950";
const secondaryButton =
  "rounded-lg border border-zinc-200 px-4 py-2 text-sm text-zinc-700 disabled:opacity-40 dark:border-zinc-800 dark:text-zinc-300";
