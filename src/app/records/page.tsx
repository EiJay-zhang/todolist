import { Suspense } from "react";
import { PageShell } from "@/components/app-frame";
import { RecordsScreen } from "@/components/records-screen";

export default function RecordsPage() {
  return (
    <PageShell>
      <Suspense fallback={<p className="text-sm text-zinc-500">加载中…</p>}>
        <RecordsScreen />
      </Suspense>
    </PageShell>
  );
}
