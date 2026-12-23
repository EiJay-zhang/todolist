import { isTauriRuntime } from "@/lib/app-fetch";

export type DesktopNotificationPermission = "granted" | "denied" | "default";

async function desktopPermissionCommand(command: "notification_permission" | "request_notification_permission") {
  const { invoke } = await import("@tauri-apps/api/core");
  const state = await invoke<string>(command);
  if (state === "granted" || state === "denied" || state === "default") {
    return state;
  }
  return "denied";
}

export async function desktopNotificationPermission(): Promise<DesktopNotificationPermission> {
  if (!isTauriRuntime()) {
    return "denied";
  }
  return desktopPermissionCommand("notification_permission");
}

export async function desktopNotificationGranted() {
  return (await desktopNotificationPermission()) === "granted";
}

export async function requestDesktopNotification() {
  if (!isTauriRuntime()) {
    return false;
  }
  return (await desktopPermissionCommand("request_notification_permission")) === "granted";
}

function isMacDesktop() {
  return typeof navigator !== "undefined" && /Mac OS X|Macintosh/.test(navigator.userAgent);
}

export async function notifyDesktop(title: string, body: string) {
  if (!(await desktopNotificationGranted())) {
    return false;
  }
  if (isMacDesktop()) {
    const { invoke } = await import("@tauri-apps/api/core");
    await invoke("notify_desktop", { title, body });
    return true;
  }
  const { sendNotification } = await import("@tauri-apps/plugin-notification");
  sendNotification({ title, body });
  return true;
}

export async function openDesktopUrl(url: string) {
  if (!isTauriRuntime()) {
    return false;
  }
  const { openUrl } = await import("@tauri-apps/plugin-opener");
  await openUrl(url);
  return true;
}

export async function saveDesktopFile(blob: Blob, filename: string) {
  if (!isTauriRuntime()) {
    return false;
  }
  const { invoke } = await import("@tauri-apps/api/core");
  const bytes = Array.from(new Uint8Array(await blob.arrayBuffer()));
  await invoke("save_export", { filename, bytes });
  return true;
}
