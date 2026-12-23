"use client";

import { useEffect, useSyncExternalStore } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ServerSetupScreen } from "@/components/server-setup";
import { api } from "@/lib/client-api";
import { apiBase, isDesktopApp, subscribeDesktopRuntime } from "@/lib/runtime";

function useDesktopReady() {
  return useSyncExternalStore(
    () => () => undefined,
    () => true,
    () => false,
  );
}

function useDesktopBase() {
  return useSyncExternalStore(subscribeDesktopRuntime, apiBase, () => "");
}

function DesktopAuthGate() {
  const router = useRouter();
  const pathname = usePathname();
  const base = useDesktopBase();

  useEffect(() => {
    if (!base) {
      return;
    }
    let cancel = false;
    void api<{ email: string | null }>("/api/auth/session").then(
      (session) => {
        if (cancel) {
          return;
        }
        if (!session.email && pathname !== "/login") {
          router.replace("/login");
          return;
        }
        if (session.email && pathname === "/login") {
          router.replace("/");
        }
      },
      () => undefined,
    );
    return () => {
      cancel = true;
    };
  }, [base, pathname, router]);

  return null;
}

export function DesktopShell({ children }: { children: React.ReactNode }) {
  const desktop = isDesktopApp();
  const ready = useDesktopReady();
  const base = useDesktopBase();

  if (!desktop) {
    return children;
  }
  if (!ready) {
    return <p className="px-4 py-12 text-center text-sm text-zinc-500">加载中…</p>;
  }
  if (!base) {
    return <ServerSetupScreen />;
  }
  return (
    <>
      <DesktopAuthGate />
      {children}
    </>
  );
}
