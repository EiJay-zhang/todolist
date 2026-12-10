"use client";

import { useEffect } from "react";
import { writeStoredJson } from "@/components/use-stored-json";
import { api } from "@/lib/client-api";
import {
  COUNTDOWN_STORAGE_KEY,
  STOPWATCH_STORAGE_KEY,
  prefsGeneration,
  pushPrefs,
  type PrefsResponse,
} from "@/lib/prefs";
import { readTheme, saveTheme } from "@/lib/theme";

export function PrefsBoot() {
  useEffect(() => {
    const start = prefsGeneration();
    let cancel = false;
    api<PrefsResponse>("/api/prefs")
      .then((prefs) => {
        if (cancel || prefsGeneration() !== start) {
          return;
        }
        if (prefs.theme) {
          saveTheme(prefs.theme, { sync: false });
        } else {
          const local = readTheme();
          if (local) {
            void pushPrefs({ theme: local }).catch(() => undefined);
          }
        }
        const timer = prefs.timer;
        if (timer && (timer.countdown || timer.stopwatch)) {
          if (timer.countdown) {
            writeStoredJson(COUNTDOWN_STORAGE_KEY, timer.countdown);
          }
          if (timer.stopwatch) {
            writeStoredJson(STOPWATCH_STORAGE_KEY, timer.stopwatch);
          }
          return;
        }
        const countdown = localStorage.getItem(COUNTDOWN_STORAGE_KEY);
        const stopwatch = localStorage.getItem(STOPWATCH_STORAGE_KEY);
        if (!countdown && !stopwatch) {
          return;
        }
        const body: Record<string, unknown> = {};
        if (countdown) {
          body.countdown = JSON.parse(countdown);
        }
        if (stopwatch) {
          body.stopwatch = JSON.parse(stopwatch);
        }
        void pushPrefs({ timer: body }).catch(() => undefined);
      })
      .catch(() => undefined);
    return () => {
      cancel = true;
    };
  }, []);

  return null;
}
