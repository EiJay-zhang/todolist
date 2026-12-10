export const THEME_STORAGE_KEY = "todolist.theme.v1";

export type ThemeVars = Record<string, string>;

export type SavedTheme = {
  id: string;
  color: string;
  vars: ThemeVars;
};

export type ThemePreset = {
  id: string;
  name: string;
  color: string;
  vars: ThemeVars;
};

const paperVars: ThemeVars = {
  "--zinc-50": "#f7f3ec",
  "--zinc-100": "#efe6d6",
  "--zinc-200": "#e3d5c0",
  "--zinc-300": "#cdbba3",
  "--zinc-400": "#a89278",
  "--zinc-500": "#8a7360",
  "--zinc-600": "#6d5948",
  "--zinc-700": "#574536",
  "--zinc-800": "#3c2e24",
  "--zinc-900": "#2a211b",
  "--zinc-950": "#1c1612",
  "--page": "#f3ecdf",
  "--glow": "rgba(214, 164, 104, 0.38)",
  "--glow-2": "rgba(116, 146, 124, 0.24)",
  "--page-dark": "#14110e",
  "--glow-dark": "rgba(132, 82, 40, 0.32)",
  "--glow-2-dark": "rgba(64, 96, 82, 0.24)",
  "--selection": "#e7d3b0",
  "--selection-ink": "#1c1612",
  "--foreground": "#1c1612",
};

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export function hexToHsl(hex: string): { h: number; s: number; l: number } | null {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!match) {
    return null;
  }
  const value = Number.parseInt(match[1], 16);
  const red = ((value >> 16) & 255) / 255;
  const green = ((value >> 8) & 255) / 255;
  const blue = (value & 255) / 255;
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const lightness = (max + min) / 2;
  const delta = max - min;
  if (delta === 0) {
    return { h: 0, s: 0, l: lightness * 100 };
  }
  const saturation = delta / (1 - Math.abs(2 * lightness - 1));
  let hue = 0;
  if (max === red) {
    hue = ((green - blue) / delta) % 6;
  } else if (max === green) {
    hue = (blue - red) / delta + 2;
  } else {
    hue = (red - green) / delta + 4;
  }
  hue *= 60;
  if (hue < 0) {
    hue += 360;
  }
  return { h: hue, s: saturation * 100, l: lightness * 100 };
}

function hsl(h: number, s: number, l: number) {
  return `hsl(${Math.round(h)} ${Math.round(s)}% ${Math.round(l)}%)`;
}

function hsla(h: number, s: number, l: number, alpha: number) {
  return `hsla(${Math.round(h)} ${Math.round(s)}% ${Math.round(l)}% / ${alpha})`;
}

export function paletteFromColor(hex: string): ThemeVars | null {
  const parsed = hexToHsl(hex);
  if (!parsed) {
    return null;
  }
  const hue = parsed.h;
  const chroma = clamp(parsed.s, 22, 64);
  const accent = (hue + 28) % 360;
  return {
    "--zinc-50": hsl(hue, chroma * 0.28, 97),
    "--zinc-100": hsl(hue, chroma * 0.42, 91),
    "--zinc-200": hsl(hue, chroma * 0.5, 83),
    "--zinc-300": hsl(hue, chroma * 0.48, 72),
    "--zinc-400": hsl(hue, chroma * 0.46, 58),
    "--zinc-500": hsl(hue, chroma * 0.42, 45),
    "--zinc-600": hsl(hue, chroma * 0.4, 36),
    "--zinc-700": hsl(hue, chroma * 0.42, 28),
    "--zinc-800": hsl(hue, chroma * 0.46, 21),
    "--zinc-900": hsl(hue, chroma * 0.5, 16),
    "--zinc-950": hsl(hue, chroma * 0.55, 12),
    "--page": hsl(hue, chroma * 0.34, 93),
    "--glow": hsla(hue, Math.min(chroma + 8, 72), 58, 0.42),
    "--glow-2": hsla(accent, chroma * 0.35, 50, 0.24),
    "--page-dark": hsl(hue, chroma * 0.4, 8),
    "--glow-dark": hsla(hue, Math.min(chroma + 6, 68), 32, 0.4),
    "--glow-2-dark": hsla(accent, chroma * 0.3, 24, 0.26),
    "--selection": hsl(hue, chroma * 0.7, 78),
    "--selection-ink": hsl(hue, chroma * 0.45, 14),
    "--foreground": hsl(hue, chroma * 0.45, 12),
  };
}

function preset(id: string, name: string, color: string, vars = paletteFromColor(color)): ThemePreset {
  if (!vars) {
    throw new Error(`无效的主题色 ${color}`);
  }
  return { id, name, color, vars };
}

export const themePresets: ThemePreset[] = [
  { id: "paper", name: "纸色", color: "#c4a46c", vars: paperVars },
  preset("stone", "石板", "#8d8680"),
  preset("mist", "雾蓝", "#6f8fbf"),
  preset("moss", "森绿", "#6d9478"),
  preset("dusk", "暮紫", "#8d78a8"),
  preset("rose", "胭脂", "#c47b84"),
];

export function normalizeHex(value: string): string | null {
  const match = /^#?([0-9a-f]{6})$/i.exec(value.trim());
  if (!match) {
    return null;
  }
  return `#${match[1].toLowerCase()}`;
}

export function applyThemeVars(vars: ThemeVars) {
  const root = document.documentElement;
  for (const [key, value] of Object.entries(vars)) {
    root.style.setProperty(key, value);
  }
}

export function saveTheme(theme: SavedTheme, options?: { sync?: boolean }) {
  applyThemeVars(theme.vars);
  localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(theme));
  if (options?.sync === false) {
    return;
  }
  void import("@/lib/prefs").then(({ pushPrefs }) => pushPrefs({ theme }).catch(() => undefined));
}

export function readTheme(): SavedTheme | null {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<SavedTheme>;
    if (!parsed || typeof parsed.id !== "string" || typeof parsed.color !== "string" || !parsed.vars) {
      return null;
    }
    return { id: parsed.id, color: parsed.color, vars: parsed.vars };
  } catch {
    return null;
  }
}
