const TOKEN_KEY = "todolist.desktop.token";
const API_BASE_KEY = "todolist.desktop.apiBase";

function desktopWindow() {
  if (typeof window === "undefined") {
    return null;
  }
  const current = window as Window & {
    __TAURI_INTERNALS__?: unknown;
    __TAURI__?: unknown;
  };
  if (current.__TAURI_INTERNALS__ != null || current.__TAURI__ != null) {
    return current;
  }
  return null;
}

export function isDesktopApp() {
  return desktopWindow() != null;
}

function readStored(key: string) {
  if (!isDesktopApp()) {
    return "";
  }
  try {
    return localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
}

function writeStored(key: string, value: string) {
  if (!isDesktopApp()) {
    return;
  }
  try {
    if (value) {
      localStorage.setItem(key, value);
    } else {
      localStorage.removeItem(key);
    }
  } catch {
    // 桌面端存不下时，下次启动再重新填写或登录。
  }
}

export function apiBase() {
  return readStored(API_BASE_KEY).replace(/\/$/, "");
}

export function setApiBase(value: string) {
  writeStored(API_BASE_KEY, value.trim().replace(/\/$/, ""));
}

export function authToken() {
  return readStored(TOKEN_KEY);
}

export function setAuthToken(token: string) {
  writeStored(TOKEN_KEY, token);
}

export function clearAuthToken() {
  writeStored(TOKEN_KEY, "");
}

export function resolveApiUrl(path: string) {
  if (/^https?:\/\//i.test(path)) {
    return path;
  }
  const base = apiBase();
  const next = path.startsWith("/") ? path : `/${path}`;
  return base ? `${base}${next}` : next;
}

export function rememberDesktopToken(payload: unknown) {
  if (!isDesktopApp() || !payload || typeof payload !== "object" || !("token" in payload)) {
    return;
  }
  const token = payload.token;
  if (typeof token === "string" && token) {
    setAuthToken(token);
  }
}
