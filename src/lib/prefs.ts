import { api } from "@/lib/client-api";
import type { SavedTheme } from "@/lib/theme";

export const COUNTDOWN_STORAGE_KEY = "todolist.countdown.v1";
export const STOPWATCH_STORAGE_KEY = "todolist.stopwatch.v1";
export const RETURN_STORAGE_KEY = "todolist.return";

export type PrefsResponse = {
  theme: SavedTheme | null;
  timer: { countdown?: unknown; stopwatch?: unknown } | null;
};

let generation = 0;

export function prefsGeneration() {
  return generation;
}

export function bumpPrefs() {
  generation += 1;
}

export async function pushPrefs(body: { theme?: SavedTheme | null; timer?: Record<string, unknown> }) {
  bumpPrefs();
  await api("/api/prefs", { method: "PATCH", body: JSON.stringify(body) });
}
