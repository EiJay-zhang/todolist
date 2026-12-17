import { Suspense } from "react";
import { PageShell } from "@/components/app-frame";
import { DiaryScreen } from "@/components/diary-screen";

export default function DiaryPage() {
  return (
    <PageShell>
      <Suspense fallback={<p className="text-sm text-zinc-500">加载中…</p>}>
        <DiaryScreen />
      </Suspense>
    </PageShell>
  );
}
