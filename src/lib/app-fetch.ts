export function isTauriRuntime() {
  if (typeof window === "undefined") {
    return false;
  }
  const current = window as Window & {
    __TAURI_INTERNALS__?: unknown;
    __TAURI__?: unknown;
  };
  return current.__TAURI_INTERNALS__ != null || current.__TAURI__ != null;
}

export async function appFetch(input: string, init?: RequestInit): Promise<Response> {
  if (isTauriRuntime()) {
    const { fetch: tauriFetch } = await import("@tauri-apps/plugin-http");
    return tauriFetch(input, init);
  }
  return fetch(input, init);
}
