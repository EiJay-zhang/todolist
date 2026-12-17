import { Suspense } from "react";
import { PageShell } from "@/components/app-frame";
import { MemoScreen } from "@/components/memo-screen";

export default function MemoPage() {
  return (
    <PageShell>
      <Suspense fallback={<p className="text-sm text-zinc-500">加载中…</p>}>
        <MemoScreen />
      </Suspense>
    </PageShell>
  );
}
