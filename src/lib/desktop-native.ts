import { isTauriRuntime } from "@/lib/app-fetch";
import { isMobileClient } from "@/lib/runtime";

export type DesktopNotificationPermission = "granted" | "denied" | "default";

async function desktopPermissionCommand(command: "notification_permission" | "request_notification_permission") {
  const { invoke } = await import("@tauri-apps/api/core");
  const state = await invoke<string>(command);
  if (state === "granted" || state === "denied" || state === "default") {
    return state;
  }
  return "denied";
}

async function pluginPermissionState(): Promise<DesktopNotificationPermission> {
  const { isPermissionGranted } = await import("@tauri-apps/plugin-notification");
  return (await isPermissionGranted()) ? "granted" : "default";
}

function isMacDesktop() {
  if (typeof navigator === "undefined" || isMobileClient()) {
    return false;
  }
  return /Mac OS X|Macintosh/.test(navigator.userAgent);
}

export async function desktopNotificationPermission(): Promise<DesktopNotificationPermission> {
  if (!isTauriRuntime()) {
    return "denied";
  }
  if (isMacDesktop()) {
    return desktopPermissionCommand("notification_permission");
  }
  return pluginPermissionState();
}

export async function desktopNotificationGranted() {
  return (await desktopNotificationPermission()) === "granted";
}

export async function requestDesktopNotification() {
  if (!isTauriRuntime()) {
    return false;
  }
  if (isMacDesktop()) {
    return (await desktopPermissionCommand("request_notification_permission")) === "granted";
  }
  const { requestPermission } = await import("@tauri-apps/plugin-notification");
  return (await requestPermission()) === "granted";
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

async function shareNativeFile(blob: Blob, filename: string) {
  const file = new File([blob], filename, {
    type: blob.type || "application/octet-stream",
  });
  if (typeof navigator.share === "function") {
    const payload = { files: [file], title: filename };
    if (!navigator.canShare || navigator.canShare(payload)) {
      try {
        await navigator.share(payload);
        return true;
      } catch (caught) {
        if (caught instanceof DOMException && caught.name === "AbortError") {
          return true;
        }
      }
    }
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
  return true;
}

export async function saveDesktopFile(blob: Blob, filename: string) {
  if (!isTauriRuntime()) {
    return false;
  }
  if (isMobileClient()) {
    return shareNativeFile(blob, filename);
  }
  const { invoke } = await import("@tauri-apps/api/core");
  const bytes = Array.from(new Uint8Array(await blob.arrayBuffer()));
  await invoke("save_export", { filename, bytes });
  return true;
}
