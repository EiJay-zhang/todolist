import Link from "next/link";
import { logout } from "@/app/actions/auth";

const links = [
  { href: "/", id: "todos", label: "待办" },
  { href: "/timer", id: "timer", label: "计时" },
  { href: "/calendar", id: "calendar", label: "日历" },
  { href: "/anniversary", id: "anniversary", label: "纪念日" },
] as const;

export function PageShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-1 flex-col items-center px-6 py-16">
      <main className="w-full max-w-xl">{children}</main>
    </div>
  );
}

export function DatabaseError() {
  return (
    <p className="text-sm text-rose-700 dark:text-rose-400">
      暂时连不上数据库。先启动 Postgres，并确认 DATABASE_URL。
    </p>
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
  active: (typeof links)[number]["id"];
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-8">
      <header className="space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-2">
            <p className="text-sm font-medium tracking-wide text-zinc-500 uppercase">
              Self-hosted
            </p>
            <h1 className="text-4xl font-semibold tracking-tight">{title}</h1>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">{email}</p>
          </div>
          <form action={logout}>
            <button
              type="submit"
              className="text-sm text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-50"
            >
              退出
            </button>
          </form>
        </div>
        <nav className="flex flex-wrap gap-2" aria-label="模块">
          {links.map((link) => {
            const current = active === link.id;
            return (
              <Link
                key={link.id}
                href={link.href}
                aria-current={current ? "page" : undefined}
                className={`rounded-full px-3 py-1 text-sm ${
                  current
                    ? "bg-zinc-950 text-white dark:bg-zinc-50 dark:text-zinc-950"
                    : "text-zinc-600 hover:bg-zinc-200 dark:text-zinc-400 dark:hover:bg-zinc-800"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>
      </header>
      {children}
    </div>
  );
}
