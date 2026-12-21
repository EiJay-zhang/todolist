"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AppFrame } from "@/components/app-frame";
import { NoteImagePicker, NoteRow } from "@/components/note-row";
import { ScrollToHash } from "@/components/scroll-to-hash";
import { useQuery } from "@/components/use-query";
import { api, errorMessage } from "@/lib/client-api";
import { noteImagePayload, type NoteDraftImage, type NoteItem } from "@/lib/notes";

type SessionResponse = { email: string | null };
type NoteResponse = { notes: NoteItem[] };

const fieldClass =
  "w-full rounded-xl border border-zinc-200 bg-white/90 px-3 py-2 text-sm shadow-sm outline-none transition focus:border-zinc-400 focus:ring-4 focus:ring-zinc-200/80 dark:border-zinc-800 dark:bg-zinc-950 dark:focus:ring-zinc-800";

export function NoteScreen() {
  const router = useRouter();
  const session = useQuery<SessionResponse>("/api/auth/session");

  useEffect(() => {
    if (session.data && !session.data.email) {
      router.push("/login");
    }
  }, [router, session.data]);

  if (session.error && !session.data) {
    return <p className="text-sm text-rose-700 dark:text-rose-400">{session.error}</p>;
  }
  if (!session.data?.email) {
    return <p className="text-sm text-zinc-500">加载中…</p>;
  }

  return (
    <AppFrame email={session.data.email} title="随记" active="notes">
      <NoteList />
    </AppFrame>
  );
}

function NoteList() {
  const notes = useQuery<NoteResponse>("/api/notes");
  const [drafts, setDrafts] = useState<NoteDraftImage[]>([]);
  const [actionError, setActionError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function change(task: () => Promise<void>) {
    setActionError(null);
    try {
      await task();
      await notes.reload();
      return true;
    } catch (caught) {
      setActionError(errorMessage(caught));
      return false;
    }
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const payload = new FormData(form);
    const body = String(payload.get("body") ?? "");
    if (!body.trim() && drafts.length === 0) {
      setActionError("请填写内容");
      return;
    }
    setPending(true);
    const created = await change(() =>
      api("/api/notes", {
        method: "POST",
        body: JSON.stringify({
          title: payload.get("title"),
          body,
          images: noteImagePayload(drafts),
        }),
      }),
    );
    setPending(false);
    if (created) {
      form.reset();
      setDrafts([]);
    }
  }

  const loadError = (notes.error && !notes.data && notes.error) || null;
  if (loadError) {
    return <p className="text-sm text-rose-700 dark:text-rose-400">{loadError}</p>;
  }
  if (!notes.data) {
    return <p className="text-sm text-zinc-500">加载中…</p>;
  }

  return (
    <>
      <ScrollToHash ready />
      <p className="mb-4 text-sm text-zinc-500">随手写下的内容，也可以上传图片。标题可以空着，按写下的时间排。</p>
      <form onSubmit={(event) => void onSubmit(event)} className="flex flex-col gap-2">
        <label htmlFor="note-title" className="sr-only">
          标题
        </label>
        <input
          id="note-title"
          name="title"
          maxLength={200}
          placeholder="标题，可以不写"
          className={fieldClass}
        />
        <label htmlFor="note-body" className="sr-only">
          内容
        </label>
        <textarea
          id="note-body"
          name="body"
          maxLength={8000}
          rows={5}
          placeholder="随便写点什么，也可以只放图片"
          className={fieldClass}
        />
        <NoteImagePicker inputId="note-images" drafts={drafts} onChange={setDrafts} onError={setActionError} />
        <div>
          <button
            type="submit"
            disabled={pending}
            className="rounded-xl bg-zinc-950 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-zinc-800 disabled:opacity-60 dark:bg-zinc-50 dark:text-zinc-950 dark:hover:bg-white"
          >
            记下
          </button>
        </div>
      </form>
      {actionError ? (
        <p className="mt-3 text-sm text-rose-700 dark:text-rose-400">{actionError}</p>
      ) : null}
      {notes.data.notes.length === 0 ? (
        <p className="mt-8 text-sm text-zinc-500">还没有随记。</p>
      ) : (
        <ul className="mt-8 overflow-hidden rounded-2xl border border-zinc-200 bg-white/60 px-4 dark:border-zinc-800 dark:bg-zinc-950/40">
          {notes.data.notes.map((item) => (
            <NoteRow
              key={item.id}
              itemId={item.id}
              title={item.title}
              body={item.body}
              images={item.images ?? []}
              updatedAt={item.updatedAt}
              onSave={(input) =>
                change(() =>
                  api(`/api/notes/${item.id}`, {
                    method: "PATCH",
                    body: JSON.stringify(input),
                  }),
                )
              }
              onDelete={() => change(() => api(`/api/notes/${item.id}`, { method: "DELETE" }))}
            />
          ))}
        </ul>
      )}
    </>
  );
}
