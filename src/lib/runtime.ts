import { appFetch } from "@/lib/app-fetch";

const TOKEN_KEY = "todolist.desktop.token";
const API_BASE_KEY = "todolist.desktop.apiBase";
const RUNTIME_EVENT = "todolist-desktop-runtime";

function nativeWindow() {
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

export function isNativeApp() {
  if (process.env.NEXT_PUBLIC_DESKTOP === "1") {
    return true;
  }
  return nativeWindow() != null;
}

export function isDesktopApp() {
  return isNativeApp();
}

export function isMobileClient() {
  if (typeof navigator === "undefined") {
    return false;
  }
  return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
}

export function nativeClientName() {
  return isMobileClient() ? "app" : "desktop";
}

export function appVersion() {
  return process.env.NEXT_PUBLIC_APP_VERSION || "0.1.0";
}

function readStored(key: string) {
  if (!isNativeApp() || typeof window === "undefined") {
    return "";
  }
  try {
    return localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
}

function writeStored(key: string, value: string) {
  if (!isNativeApp() || typeof window === "undefined") {
    return;
  }
  try {
    if (value) {
      localStorage.setItem(key, value);
    } else {
      localStorage.removeItem(key);
    }
    window.dispatchEvent(new Event(RUNTIME_EVENT));
  } catch {
    // 安装包客户端存不下时，下次启动再重新填写或登录。
  }
}

export function subscribeDesktopRuntime(onChange: () => void) {
  if (typeof window === "undefined") {
    return () => undefined;
  }
  window.addEventListener(RUNTIME_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(RUNTIME_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function subscribeNativeRuntime(onChange: () => void) {
  return subscribeDesktopRuntime(onChange);
}

export function normalizeApiBase(value: string) {
  const trimmed = value.trim().replace(/\/$/, "");
  if (!trimmed) {
    return "";
  }
  try {
    const url = new URL(trimmed);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return "";
    }
    const path = url.pathname === "/" ? "" : url.pathname.replace(/\/$/, "");
    return `${url.origin}${path}`;
  } catch {
    return "";
  }
}

export function apiBase() {
  return normalizeApiBase(readStored(API_BASE_KEY));
}

export function setApiBase(value: string) {
  writeStored(API_BASE_KEY, normalizeApiBase(value));
}

export function clearApiBase() {
  writeStored(API_BASE_KEY, "");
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

export function rememberNativeToken(payload: unknown) {
  if (!isNativeApp() || !payload || typeof payload !== "object" || !("token" in payload)) {
    return;
  }
  const token = payload.token;
  if (typeof token === "string" && token) {
    setAuthToken(token);
  }
}

export function rememberDesktopToken(payload: unknown) {
  rememberNativeToken(payload);
}

export async function probeApiBase(base: string) {
  const target = normalizeApiBase(base);
  if (!target) {
    throw new Error("请填写以 http:// 或 https:// 开头的服务器地址");
  }
  let response: Response;
  try {
    response = await appFetch(`${target}/api/auth/session`, {
      cache: "no-store",
      credentials: "omit",
    });
  } catch {
    throw new Error("连不上服务器");
  }
  const payload: unknown = await response.json().catch(() => null);
  if (
    !response.ok ||
    !payload ||
    typeof payload !== "object" ||
    !("hasAccount" in payload)
  ) {
    throw new Error("这个地址不是记事服务");
  }
  return target;
}
