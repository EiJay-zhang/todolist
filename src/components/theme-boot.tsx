"use client";

import { useLayoutEffect } from "react";
import { applyThemeVars, readTheme } from "@/lib/theme";

export function ThemeBoot() {
  useLayoutEffect(() => {
    const saved = readTheme();
    if (saved) {
      applyThemeVars(saved.vars);
    }
  }, []);

  return null;
}
