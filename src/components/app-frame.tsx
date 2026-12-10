"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogoutButton } from "@/components/logout-button";
import { RETURN_STORAGE_KEY } from "@/lib/prefs";

const links = [
  { href: "/", id: "todos", label: "待办" },
  { href: "/memo", id: "memo", label: "备忘录" },
  { href: "/guides", id: "guides", label: "攻略" },
  { href: "/days/anniversary", id: "days", label: "日子" },
  { href: "/calendar", id: "calendar", label: "日历" },
  { href: "/timer", id: "timer", label: "计时" },
] as const;

function headerLinkClass(current: boolean) {
  return `text-sm ${
    current
      ? "font-medium text-zinc-950 dark:text-zinc-50"
      : "text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-50"
  }`;
}

const shellClass =
  "w-full max-w-2xl rounded-[28px] border border-zinc-200/80 bg-zinc-50/90 px-5 py-7 shadow-[0_24px_70px_-36px_rgba(72,42,16,0.55)] backdrop-blur-md sm:px-8 sm:py-9 dark:border-white/10 dark:bg-zinc-900/80 dark:shadow-[0_24px_70px_-36px_rgba(0,0,0,0.7)]";

export function PageShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-1 flex-col items-center px-4 py-8 sm:px-6 sm:py-14">
      <main className={shellClass}>{children}</main>
    </div>
  );
}

export function AppFrame({
  email,
  title,
  active,
  children,
}: {
  email: string;
  title: string;
  active: (typeof links)[number]["id"] | "account" | "theme";
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const settings = active === "account" || active === "theme";
  const [backHref, setBackHref] = useState("/");

  useEffect(() => {
    if (settings) {
      const saved = sessionStorage.getItem(RETURN_STORAGE_KEY);
      setBackHref(saved && isModulePath(saved) ? saved : "/");
      return;
    }
    if (isModulePath(pathname)) {
      sessionStorage.setItem(RETURN_STORAGE_KEY, pathname);
    }
  }, [pathname, settings]);

  return (
    <div className="space-y-8">
      <header className="space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-2">
            <p className="text-xs font-medium tracking-[0.22em] text-zinc-500">私人记事</p>
            <h1 className="text-4xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
              {title}
            </h1>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">{email}</p>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
            <Link href="/theme" aria-current={active === "theme" ? "page" : undefined} className={headerLinkClass(active === "theme")}>
              主题
            </Link>
            <Link
              href="/account"
              aria-current={active === "account" ? "page" : undefined}
              className={headerLinkClass(active === "account")}
            >
              账号
            </Link>
            <LogoutButton />
          </div>
        </div>
        {settings ? (
          <Link href={backHref} className="text-sm text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-50">
            返回
          </Link>
        ) : (
          <nav
            className="flex flex-wrap gap-1 rounded-full bg-zinc-100 p-1 dark:bg-zinc-950/60"
            aria-label="模块"
          >
            {links.map((link) => {
              const current = active === link.id;
              return (
                <Link
                  key={link.id}
                  href={link.href}
                  aria-current={current ? "page" : undefined}
                  className={`rounded-full px-3 py-1.5 text-sm transition ${
                    current
                      ? "bg-white font-medium text-zinc-950 shadow-sm dark:bg-zinc-50 dark:text-zinc-950"
                      : "text-zinc-600 hover:bg-white/70 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-50"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>
        )}
      </header>
      {children}
    </div>
  );
}

function isModulePath(pathname: string) {
  return pathname === "/" || /^\/(memo|guides|calendar|timer|days)(\/|$)/.test(pathname);
}
