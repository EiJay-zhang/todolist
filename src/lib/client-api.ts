import { appFetch } from "@/lib/app-fetch";
import { saveDesktopFile } from "@/lib/desktop-native";
import {
  appVersion,
  authToken,
  clearAuthToken,
  isNativeApp,
  nativeClientName,
  resolveApiUrl,
} from "@/lib/runtime";

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "请求失败";
}

function readError(payload: unknown, fallback: string) {
  return payload &&
    typeof payload === "object" &&
    "error" in payload &&
    typeof payload.error === "string"
    ? payload.error
    : fallback;
}

function requestHeaders(init?: RequestInit) {
  const headers = new Headers(init?.headers);
  if (init?.body != null && !(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const token = authToken();
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  if (isNativeApp()) {
    if (!headers.has("X-Client")) {
      headers.set("X-Client", nativeClientName());
    }
    if (!headers.has("X-App-Version")) {
      headers.set("X-App-Version", appVersion());
    }
  }
  return headers;
}

export async function apiRequest(path: string, init?: RequestInit): Promise<Response> {
  return appFetch(resolveApiUrl(path), {
    ...init,
    headers: requestHeaders(init),
    cache: "no-store",
    credentials: isNativeApp() ? "omit" : "same-origin",
  });
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await apiRequest(path, init);
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401 && isNativeApp()) {
      clearAuthToken();
    }
    throw new ApiError(response.status, readError(payload, "请求失败"));
  }

  return payload as T;
}

export async function apiBlob(path: string, fallback = "导出失败"): Promise<Blob> {
  const response = await apiRequest(path);
  if (!response.ok) {
    const payload: unknown = await response.json().catch(() => null);
    if (response.status === 401 && isNativeApp()) {
      clearAuthToken();
    }
    throw new ApiError(response.status, readError(payload, fallback));
  }
  return response.blob();
}

export async function downloadBlob(blob: Blob, filename: string) {
  if (await saveDesktopFile(blob, filename)) {
    return;
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
