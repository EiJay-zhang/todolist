import { isTauriRuntime } from "@/lib/app-fetch";

export async function desktopNotificationGranted() {
  if (!isTauriRuntime()) {
    return false;
  }
  const { isPermissionGranted } = await import("@tauri-apps/plugin-notification");
  return isPermissionGranted();
}

export async function requestDesktopNotification() {
  if (!isTauriRuntime()) {
    return false;
  }
  const { isPermissionGranted, requestPermission } = await import("@tauri-apps/plugin-notification");
  if (await isPermissionGranted()) {
    return true;
  }
  return (await requestPermission()) === "granted";
}

export async function notifyDesktop(title: string, body: string) {
  if (!(await desktopNotificationGranted())) {
    return false;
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
