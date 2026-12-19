import { Suspense } from "react";
import { PageShell } from "@/components/app-frame";
import { NoteScreen } from "@/components/note-screen";

export default function NotesPage() {
  return (
    <PageShell>
      <Suspense fallback={<p className="text-sm text-zinc-500">加载中…</p>}>
        <NoteScreen />
      </Suspense>
    </PageShell>
  );
}
