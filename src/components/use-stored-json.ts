"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";

export function useStoredJson<T>(
  key: string,
  fallback: T,
  parse: (raw: string) => T | null,
): [T, (value: T) => void] {
  const raw = useSyncExternalStore(
    (onChange) => {
      window.addEventListener(key, onChange);
      return () => window.removeEventListener(key, onChange);
    },
    () => localStorage.getItem(key) ?? "",
    () => "",
  );

  const value = useMemo(() => {
    if (!raw) {
      return fallback;
    }
    try {
      return parse(raw) ?? fallback;
    } catch {
      return fallback;
    }
  }, [fallback, parse, raw]);

  const setValue = useCallback(
    (next: T) => {
      localStorage.setItem(key, JSON.stringify(next));
      window.dispatchEvent(new Event(key));
    },
    [key],
  );

  return [value, setValue];
}

export function writeStoredJson(key: string, value: unknown) {
  localStorage.setItem(key, JSON.stringify(value));
  window.dispatchEvent(new Event(key));
}

export function useSyncedJson<T>(
  key: string,
  part: "countdown" | "stopwatch",
  fallback: T,
  parse: (raw: string) => T | null,
): [T, (value: T) => void] {
  const [value, setLocal] = useStoredJson(key, fallback, parse);
  const setValue = useCallback(
    (next: T) => {
      setLocal(next);
      void import("@/lib/prefs").then(({ pushPrefs }) =>
        pushPrefs({ timer: { [part]: next } }).catch(() => undefined),
      );
    },
    [part, setLocal],
  );
  return [value, setValue];
}
