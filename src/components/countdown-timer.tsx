"use client";

import { useEffect, useState } from "react";
import { useSyncedJson } from "@/components/use-stored-json";
import { notifyDesktop } from "@/lib/desktop-native";
import { COUNTDOWN_STORAGE_KEY } from "@/lib/prefs";

type Status = "idle" | "running" | "paused" | "done";

type CountdownState = {
  hours: number;
  minutes: number;
  seconds: number;
  remainingMs: number;
  runningSince: number | null;
  status: Status;
};

const initialState: CountdownState = {
  hours: 0,
  minutes: 5,
  seconds: 0,
  remainingMs: 0,
  runningSince: null,
  status: "idle",
};

function clamp(value: number, max: number) {
  if (!Number.isFinite(value) || value < 0) {
    return 0;
  }
  return Math.min(max, Math.floor(value));
}

function setDuration(state: CountdownState) {
  return (state.hours * 3600 + state.minutes * 60 + state.seconds) * 1000;
}

function formatClock(ms: number) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor(total / 60) % 60;
  const seconds = total % 60;
  return [hours, minutes, seconds]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
}

function beep() {
  try {
    const audio = new AudioContext();
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.frequency.value = 880;
    oscillator.connect(gain);
    gain.connect(audio.destination);
    gain.gain.setValueAtTime(0.04, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.6);
    oscillator.start();
    oscillator.stop(audio.currentTime + 0.6);
    oscillator.onended = () => {
      void audio.close();
    };
  } catch {
    // The browser can block audio until the next click.
  }
}

function parseState(raw: string): CountdownState | null {
  const parsed = JSON.parse(raw) as Partial<CountdownState>;
  const status = parsed.status;
  if (
    status !== "idle" &&
    status !== "running" &&
    status !== "paused" &&
    status !== "done"
  ) {
    return null;
  }

  const runningSince =
    typeof parsed.runningSince === "number" ? parsed.runningSince : null;
  return {
    hours: clamp(Number(parsed.hours), 99),
    minutes: clamp(Number(parsed.minutes), 59),
    seconds: clamp(Number(parsed.seconds), 59),
    remainingMs: clamp(Number(parsed.remainingMs), 99 * 3600 * 1000),
    runningSince,
    status: status === "running" && runningSince === null ? "paused" : status,
  };
}

function displayMs(state: CountdownState, now: number | null) {
  if (state.status === "running" && state.runningSince !== null && now !== null) {
    return Math.max(0, state.remainingMs - (now - state.runningSince));
  }
  if (state.status === "idle") {
    return setDuration(state);
  }
  return Math.max(0, state.remainingMs);
}

export function CountdownTimer() {
  const [state, setState] = useSyncedJson(COUNTDOWN_STORAGE_KEY, "countdown", initialState, parseState);
  const [now, setNow] = useState<number | null>(null);
  const shown = displayMs(state, now);
  const canStart = setDuration(state) > 0;

  useEffect(() => {
    if (state.status !== "running" || state.runningSince === null) {
      return;
    }
    const id = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(id);
  }, [state.runningSince, state.status]);

  function updatePart(key: "hours" | "minutes" | "seconds", raw: string, max: number) {
    setState({ ...state, [key]: clamp(Number(raw), max) });
  }

  function start() {
    const duration = setDuration(state);
    if (state.status !== "paused" && duration <= 0) {
      return;
    }
    setNow(Date.now());
    setState({
      ...state,
      status: "running",
      remainingMs: state.status === "paused" ? state.remainingMs : duration,
      runningSince: Date.now(),
    });
  }

  function pause() {
    setState({
      ...state,
      status: "paused",
      remainingMs: displayMs(state, Date.now()),
      runningSince: null,
    });
  }

  function reset() {
    setNow(null);
    setState({
      ...state,
      status: "idle",
      remainingMs: 0,
      runningSince: null,
    });
  }

  return (
    <section className="space-y-4" aria-label="倒计时">
      <div className="space-y-1">
        <h2 className="text-sm font-medium">倒计时</h2>
        <p className="text-sm text-zinc-500">设定一段时间，到点会响一声。</p>
      </div>
      <p
        className="rounded-3xl bg-zinc-100 px-5 py-7 text-center font-mono text-5xl tracking-tight text-zinc-950 tabular-nums dark:bg-zinc-950 dark:text-zinc-50"
        aria-live={state.status === "done" ? "assertive" : "off"}
      >
        {formatClock(shown)}
      </p>
      {state.status === "done" ? (
        <p className="text-sm text-emerald-700 dark:text-emerald-400">时间到</p>
      ) : null}
      {state.status === "idle" ? (
        <div className="grid grid-cols-3 gap-2">
          <TimeField
            label="时"
            value={state.hours}
            max={99}
            onChange={(value) => updatePart("hours", value, 99)}
          />
          <TimeField
            label="分"
            value={state.minutes}
            max={59}
            onChange={(value) => updatePart("minutes", value, 59)}
          />
          <TimeField
            label="秒"
            value={state.seconds}
            max={59}
            onChange={(value) => updatePart("seconds", value, 59)}
          />
        </div>
      ) : null}
      <div className="flex gap-2">
        {state.status === "running" ? (
          <button type="button" onClick={pause} className={primaryButton}>
            暂停
          </button>
        ) : (
          <button
            type="button"
            onClick={start}
            disabled={!canStart && state.status !== "paused"}
            className={primaryButton}
          >
            {state.status === "paused" ? "继续" : "开始"}
          </button>
        )}
        <button type="button" onClick={reset} className={secondaryButton}>
          重置
        </button>
      </div>
    </section>
  );
}

function TimeField({
  label,
  value,
  max,
  onChange,
}: {
  label: string;
  value: number;
  max: number;
  onChange: (value: string) => void;
}) {
  return (
    <label className="space-y-1 text-sm">
      <span className="text-zinc-500">{label}</span>
      <input
        type="number"
        min={0}
        max={max}
        inputMode="numeric"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-xl border border-zinc-200 bg-white/90 px-3 py-2 font-mono text-sm shadow-sm outline-none transition focus:border-zinc-400 focus:ring-4 focus:ring-zinc-200/80 dark:border-zinc-800 dark:bg-zinc-950 dark:focus:ring-zinc-800"
      />
    </label>
  );
}

export function TimerRunner() {
  const [state, setState] = useSyncedJson(COUNTDOWN_STORAGE_KEY, "countdown", initialState, parseState);

  useEffect(() => {
    if (state.status !== "running" || state.runningSince === null) {
      return;
    }
    const runningSince = state.runningSince;
    const remainingMs = state.remainingMs;
    const id = window.setInterval(() => {
      if (remainingMs - (Date.now() - runningSince) > 0) {
        return;
      }
      beep();
      void notifyDesktop("时间到", "倒计时结束了");
      setState({
        ...state,
        status: "done",
        remainingMs: 0,
        runningSince: null,
      });
    }, 200);
    return () => window.clearInterval(id);
  }, [setState, state]);

  return null;
}

const primaryButton =
  "rounded-xl bg-zinc-950 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-zinc-800 disabled:opacity-40 dark:bg-zinc-50 dark:text-zinc-950 dark:hover:bg-white";
const secondaryButton =
  "rounded-xl border border-zinc-200 bg-white/80 px-4 py-2 text-sm text-zinc-700 shadow-sm transition hover:bg-white dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300";
