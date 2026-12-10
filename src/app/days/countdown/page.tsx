import { PageShell } from "@/components/app-frame";
import { DaysScreen } from "@/components/days-screen";

export default function DaysCountdownPage() {
  return (
    <PageShell>
      <DaysScreen section="countdown" />
    </PageShell>
  );
}
