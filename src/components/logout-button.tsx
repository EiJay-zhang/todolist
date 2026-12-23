"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client-api";
import { clearAuthToken } from "@/lib/runtime";

export function LogoutButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        setPending(true);
        void api("/api/auth/logout", { method: "POST" })
          .catch(() => undefined)
          .finally(() => {
            clearAuthToken();
            router.push("/login");
            router.refresh();
          });
      }}
      className="text-sm text-zinc-500 hover:text-zinc-950 disabled:opacity-60 dark:hover:text-zinc-50"
    >
      退出
    </button>
  );
}
