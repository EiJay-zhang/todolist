import { PageShell } from "@/components/app-frame";
import { LedgerScreen } from "@/components/ledger-screen";

export default function LedgerPage() {
  return (
    <PageShell>
      <LedgerScreen />
    </PageShell>
  );
}
