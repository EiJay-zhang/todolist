import { Suspense } from "react";
import { PageShell } from "@/components/app-frame";
import { SearchScreen } from "@/components/search-screen";

export default function SearchPage() {
  return (
    <PageShell>
      <Suspense fallback={<p className="text-sm text-zinc-500">加载中…</p>}>
        <SearchScreen />
      </Suspense>
    </PageShell>
  );
}
