"use client";

import { useEffect } from "react";

export function ScrollToHash({ ready }: { ready: boolean }) {
  useEffect(() => {
    if (!ready) {
      return;
    }
    const id = window.location.hash.slice(1);
    if (!id) {
      return;
    }
    document.getElementById(id)?.scrollIntoView({ block: "center" });
  }, [ready]);
  return null;
}
