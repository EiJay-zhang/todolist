"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { NoteImage as NotePreview, useNoteImageUrl } from "@/components/note-image";
import { errorMessage } from "@/lib/client-api";
import { isTauriRuntime } from "@/lib/app-fetch";
import { openDesktopUrl } from "@/lib/desktop-native";
import {
  appendNoteImages,
  noteFilesFromClipboard,
  noteHeading,
  noteImagePayload,
  splitNoteLinks,
  type NoteDraftImage,
  type NoteImage,
} from "@/lib/notes";

const fieldClass =
  "w-full rounded-xl border border-zinc-200 bg-white/90 px-3 py-2 text-sm shadow-sm outline-none transition focus:border-zinc-400 focus:ring-4 focus:ring-zinc-200/80 dark:border-zinc-800 dark:bg-zinc-950 dark:focus:ring-zinc-800";

function formatUpdated(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function NoteBody({ body, muted }: { body: string; muted: boolean }) {
  return (
    <span className={`block whitespace-pre-wrap break-words text-sm ${muted ? "mt-1 text-zinc-600 dark:text-zinc-400" : ""}`}>
      {splitNoteLinks(body).map((part, index) =>
        part.href ? (
          <a
            key={`${part.href}-${index}`}
            href={part.href}
            target="_blank"
            rel="noopener noreferrer"
            className="break-all underline underline-offset-2"
            onClick={(event) => {
              event.stopPropagation();
              if (!part.href || !isTauriRuntime()) {
                return;
              }
              event.preventDefault();
              void openDesktopUrl(part.href);
            }}
          >
            {part.text}
          </a>
        ) : (
          <span key={index}>{part.text}</span>
        ),
      )}
    </span>
  );
}

function NoteGallery({ noteId, images }: { noteId: string; images: NoteImage[] }) {
  if (images.length === 0) {
    return null;
  }
  return (
    <div className="mt-2 grid grid-cols-2 gap-2">
      {images.map((image) => (
        <NoteGalleryItem key={image.id} href={`/api/notes/${noteId}/images/${image.id}`} />
      ))}
    </div>
  );
}

function NoteGalleryItem({ href }: { href: string }) {
  const url = useNoteImageUrl(href);
  if (!url) {
    return null;
  }
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" onClick={(event) => event.stopPropagation()}>
      <img src={url} alt="" className="max-h-72 max-w-full rounded-xl object-contain" />
    </a>
  );
}

export function NoteImagePicker({
  inputId,
  drafts,
  onChange,
  onError,
}: {
  inputId: string;
  drafts: NoteDraftImage[];
  onChange: (next: NoteDraftImage[]) => void;
  onError: (message: string | null) => void;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const readingRef = useRef(false);
  const [reading, setReading] = useState(false);

  const addFiles = useCallback(
    async (files: File[]) => {
      if (files.length === 0 || readingRef.current) {
        return;
      }
      readingRef.current = true;
      setReading(true);
      onError(null);
      try {
        const result = await appendNoteImages(drafts, files);
        onChange(result.next);
        if (result.error) {
          onError(result.error);
        }
      } catch (caught) {
        onError(errorMessage(caught));
      } finally {
        readingRef.current = false;
        setReading(false);
      }
    },
    [drafts, onChange, onError],
  );

  useEffect(() => {
    const form = rootRef.current?.closest("form");
    if (!form) {
      return;
    }
    function onPaste(event: ClipboardEvent) {
      const files = noteFilesFromClipboard(event.clipboardData);
      if (files.length === 0) {
        return;
      }
      event.preventDefault();
      void addFiles(files);
    }
    form.addEventListener("paste", onPaste);
    return () => form.removeEventListener("paste", onPaste);
  }, [addFiles]);

  return (
    <div ref={rootRef}>
      <label className="relative inline-flex min-h-11 cursor-pointer items-center rounded-xl border border-zinc-200 bg-white/90 px-4 py-2 text-sm text-zinc-700 shadow-sm dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200">
        {reading ? "正在处理图片…" : "上传图片"}
        <input
          id={inputId}
          type="file"
          accept="image/*"
          multiple
          disabled={reading}
          className="absolute inset-0 cursor-pointer text-base opacity-0 disabled:cursor-default"
          onChange={(event) => {
            void addFiles(Array.from(event.currentTarget.files ?? []));
            event.currentTarget.value = "";
          }}
        />
      </label>
      {drafts.length > 0 ? (
        <ul className="mt-2 grid grid-cols-2 gap-2">
          {drafts.map((image) => (
            <li key={image.key} className="relative">
              <NotePreview src={image.preview} className="max-h-40 max-w-full rounded-xl object-contain" />
              <button
                type="button"
                onClick={() => onChange(drafts.filter((item) => item.key !== image.key))}
                className="absolute right-2 top-2 rounded-full bg-white/90 px-2 py-0.5 text-xs text-zinc-700 shadow-sm dark:bg-zinc-950/90 dark:text-zinc-200"
              >
                移除
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export function NoteRow({
  itemId,
  title,
  body,
  images,
  updatedAt,
  onSave,
  onDelete,
}: {
  itemId: string;
  title: string;
  body: string;
  images: NoteImage[];
  updatedAt: string;
  onSave: (input: { title: string; body: string; images: ReturnType<typeof noteImagePayload> }) => Promise<boolean>;
  onDelete: () => Promise<boolean>;
}) {
  const [editing, setEditing] = useState(false);
  const [drafts, setDrafts] = useState<NoteDraftImage[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const updated = formatUpdated(updatedAt);
  const heading = noteHeading({ title, body });

  function startEdit() {
    setDrafts(
      images.map((image) => ({
        key: image.id,
        id: image.id,
        preview: `/api/notes/${itemId}/images/${image.id}`,
      })),
    );
    setError(null);
    setEditing(true);
  }

  if (editing) {
    async function onSubmit(event: FormEvent<HTMLFormElement>) {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      const nextBody = String(form.get("body") ?? "");
      if (!nextBody.trim() && drafts.length === 0) {
        setError("请填写内容");
        return;
      }
      setPending(true);
      setError(null);
      try {
        const saved = await onSave({
          title: String(form.get("title") ?? ""),
          body: nextBody,
          images: noteImagePayload(drafts),
        });
        if (saved) {
          setEditing(false);
        }
      } catch (caught) {
        setError(errorMessage(caught));
      } finally {
        setPending(false);
      }
    }

    return (
      <li id={`item-${itemId}`} className="border-b border-zinc-200 py-4 last:border-b-0 dark:border-zinc-800">
        <form onSubmit={(event) => void onSubmit(event)} className="flex flex-col gap-2">
          <input
            name="title"
            defaultValue={title}
            maxLength={200}
            aria-label="随记标题"
            placeholder="标题，可以不写"
            className={fieldClass}
          />
          <textarea
            name="body"
            defaultValue={body}
            maxLength={8000}
            rows={6}
            aria-label="随记内容"
            className={fieldClass}
          />
          <NoteImagePicker
            inputId={`note-images-${itemId}`}
            drafts={drafts}
            onChange={setDrafts}
            onError={setError}
          />
          <div className="flex gap-3">
            <button type="submit" disabled={pending} className="text-sm">
              保存
            </button>
            <button type="button" onClick={() => setEditing(false)} className="text-sm text-zinc-500">
              取消
            </button>
          </div>
        </form>
        {error ? <p className="mt-2 text-sm text-rose-700 dark:text-rose-400">{error}</p> : null}
      </li>
    );
  }

  return (
    <li id={`item-${itemId}`} className="border-b border-zinc-200 py-4 last:border-b-0 dark:border-zinc-800">
      <div className="flex items-start gap-3">
        <div
          role="button"
          tabIndex={0}
          onClick={startEdit}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              startEdit();
            }
          }}
          className="min-w-0 flex-1 cursor-pointer text-left"
        >
          {title ? <span className="block truncate text-sm">{heading}</span> : null}
          {body ? <NoteBody body={body} muted={Boolean(title)} /> : null}
          <NoteGallery noteId={itemId} images={images} />
        </div>
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            if (!window.confirm("删除这条随记？")) {
              return;
            }
            setPending(true);
            void onDelete().finally(() => setPending(false));
          }}
          className="text-sm text-zinc-500 hover:text-rose-700 disabled:opacity-60"
        >
          删除
        </button>
      </div>
      {updated ? <p className="mt-1 text-xs text-zinc-500">{updated}</p> : null}
    </li>
  );
}
