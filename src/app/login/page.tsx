import { Suspense } from "react";
import { LoginPanel } from "@/components/login-panel";

export default function LoginPage() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-4 py-12">
      <main className="w-full max-w-md space-y-8 rounded-[28px] border border-zinc-200/80 bg-zinc-50/90 px-6 py-9 shadow-[0_24px_70px_-36px_rgba(72,42,16,0.55)] backdrop-blur-md sm:px-8 dark:border-white/10 dark:bg-zinc-900/80">
        <div className="space-y-3">
          <p className="text-xs font-medium tracking-[0.22em] text-zinc-500">私人记事</p>
          <h1 className="text-4xl font-semibold tracking-tight">ToDoList</h1>
        </div>
        <Suspense fallback={<p className="text-sm text-zinc-500">加载中…</p>}>
          <LoginPanel />
        </Suspense>
      </main>
    </div>
  );
}
