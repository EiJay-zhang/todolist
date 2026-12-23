"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const tabs = [
  { href: "/", id: "todos", label: "待办" },
  { href: "/records", id: "records", label: "记录" },
  { href: "/ledger", id: "ledger", label: "记账" },
  { href: "/account", id: "mine", label: "我的" },
] as const;

const recordPaths = ["/records", "/memo", "/notes", "/diary", "/days", "/vault", "/guides"];
const minePaths = ["/account", "/theme", "/search"];

function tabOf(pathname: string) {
  if (pathname === "/" || pathname.startsWith("/calendar") || pathname.startsWith("/timer")) {
    return "todos";
  }
  if (recordPaths.some((path) => pathname === path || pathname.startsWith(`${path}/`))) {
    return "records";
  }
  if (pathname === "/ledger" || pathname.startsWith("/ledger/")) {
    return "ledger";
  }
  if (minePaths.some((path) => pathname === path || pathname.startsWith(`${path}/`))) {
    return "mine";
  }
  return null;
}

export function MobileNav() {
  const pathname = usePathname();
  const current = tabOf(pathname);

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-zinc-200/80 bg-zinc-50/95 px-2 pt-1 backdrop-blur-md sm:hidden dark:border-white/10 dark:bg-zinc-900/95"
      style={{ paddingBottom: "max(0.5rem, env(safe-area-inset-bottom))" }}
      aria-label="模块"
    >
      <ul className="mx-auto flex max-w-2xl">
        {tabs.map((tab) => {
          const active = current === tab.id;
          return (
            <li key={tab.id} className="flex-1">
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-12 items-center justify-center rounded-xl text-sm ${
                  active
                    ? "font-medium text-zinc-950 dark:text-zinc-50"
                    : "text-zinc-500 dark:text-zinc-400"
                }`}
              >
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
