import { Suspense } from "react";
import { PageShell } from "@/components/app-frame";
import { TodoScreen } from "@/components/todo-screen";

export default function Home() {
  return (
    <PageShell>
      <Suspense fallback={<p className="text-sm text-zinc-500">加载中…</p>}>
        <TodoScreen />
      </Suspense>
    </PageShell>
  );
}
