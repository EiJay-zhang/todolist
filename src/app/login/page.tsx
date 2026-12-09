import { Suspense } from "react";
import { connection } from "next/server";
import { redirect, unstable_rethrow } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export default function LoginPage() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-6 py-16">
      <main className="w-full max-w-lg space-y-8">
        <div className="space-y-3">
          <p className="text-sm font-medium tracking-wide text-zinc-500 uppercase">
            Self-hosted
          </p>
          <h1 className="text-4xl font-semibold tracking-tight">ToDoList</h1>
        </div>
        <Suspense fallback={<p className="text-sm text-zinc-500">加载中…</p>}>
          <AuthPanel />
        </Suspense>
      </main>
    </div>
  );
}

async function AuthPanel() {
  await connection();
  const panel = await loadAuthPanel();
  if (!panel.ok) {
    return (
      <p className="text-sm text-rose-700 dark:text-rose-400">
        暂时连不上数据库。先启动 Postgres，并确认 DATABASE_URL。
      </p>
    );
  }

  return (
    <section className="space-y-4 border-t border-zinc-200 pt-6 dark:border-zinc-800">
      <div className="space-y-1">
        <h2 className="text-sm font-medium">
          {panel.hasAccount ? "登录" : "创建账号"}
        </h2>
        <p className="text-sm leading-6 text-zinc-600 dark:text-zinc-400">
          {panel.hasAccount
            ? "使用你的邮箱和密码进入待办列表。"
            : "这是第一次使用。创建唯一账号后，之后只能登录。"}
        </p>
      </div>
      <AuthForm mode={panel.hasAccount ? "login" : "setup"} />
    </section>
  );
}

async function loadAuthPanel(): Promise<
  { ok: true; hasAccount: boolean } | { ok: false }
> {
  try {
    const user = await getCurrentUser();
    if (user) {
      redirect("/");
    }

    return { ok: true, hasAccount: (await prisma.user.count()) > 0 };
  } catch (error) {
    unstable_rethrow(error);
    return { ok: false };
  }
}
