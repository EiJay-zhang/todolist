import { Suspense } from "react";
import { PageShell } from "@/components/app-frame";
import { DaysScreen } from "@/components/days-screen";

export default function DaysPage() {
  return (
    <PageShell>
      <Suspense fallback={<p className="text-sm text-zinc-500">加载中…</p>}>
        <DaysScreen />
      </Suspense>
    </PageShell>
  );
}
