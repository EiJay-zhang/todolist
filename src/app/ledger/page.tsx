import { Suspense } from "react";
import { PageShell } from "@/components/app-frame";
import { LedgerScreen } from "@/components/ledger-screen";

export default function LedgerPage() {
  return (
    <PageShell>
      <Suspense fallback={<p className="text-sm text-zinc-500">加载中…</p>}>
        <LedgerScreen />
      </Suspense>
    </PageShell>
  );
}
