"use client";

import { useState, type FormEvent } from "react";
import { RouteLine, StopEditor, draftStops, plainStops, type DraftStop } from "@/components/guide-route";
import { errorMessage } from "@/lib/client-api";
import { guideKindLabel, type GuideKind, type GuideStop } from "@/lib/guides";

const fieldClass =
  "w-full rounded-xl border border-zinc-200 bg-white/90 px-3 py-2 text-sm shadow-sm outline-none transition focus:border-zinc-400 focus:ring-4 focus:ring-zinc-200/80 dark:border-zinc-800 dark:bg-zinc-950 dark:focus:ring-zinc-800";

const dateClass =
  "rounded-xl border border-zinc-200 bg-white/90 px-3 py-2 text-sm text-zinc-950 shadow-sm outline-none transition focus:border-zinc-400 focus:ring-4 focus:ring-zinc-200/80 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-50 dark:focus:ring-zinc-800";

export type GuideDraft = {
  kind: GuideKind;
  title: string;
  place: string;
  startDate: string;
  endDate: string;
  body: string;
  stops: GuideStop[];
};

function formatUpdated(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function formatWhen(startDate: string | null, endDate: string | null) {
  if (!startDate) {
    return "";
  }
  if (!endDate || endDate === startDate) {
    return startDate;
  }
  return `${startDate} 至 ${endDate}`;
}

function KindToggle({
  name,
  value,
  onChange,
}: {
  name?: string;
  value: GuideKind;
  onChange: (kind: GuideKind) => void;
}) {
  return (
    <div className="flex w-fit gap-1 rounded-full bg-zinc-100 p-1 dark:bg-zinc-950/60" role="group" aria-label="类型">
      {(["guide", "plan"] as const).map((kind) => {
        const current = value === kind;
        return (
          <button
            key={kind}
            type="button"
            aria-pressed={current}
            onClick={() => onChange(kind)}
            className={`rounded-full px-3 py-1 text-sm transition ${
              current
                ? "bg-white font-medium text-zinc-950 shadow-sm dark:bg-zinc-50 dark:text-zinc-950"
                : "text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-50"
            }`}
          >
            {guideKindLabel[kind]}
          </button>
        );
      })}
      {name ? <input type="hidden" name={name} value={value} /> : null}
    </div>
  );
}

export function GuideRow({
  itemId,
  kind,
  title,
  place,
  startDate,
  endDate,
  body,
  stops,
  updatedAt,
  onSave,
  onDelete,
}: {
  itemId: string;
  kind: GuideKind;
  title: string;
  place: string;
  startDate: string | null;
  endDate: string | null;
  body: string;
  stops: GuideStop[];
  updatedAt: string;
  onSave: (input: GuideDraft) => Promise<boolean>;
  onDelete: () => Promise<boolean>;
}) {
  const [editing, setEditing] = useState(false);
  const [draftKind, setDraftKind] = useState<GuideKind>(kind);
  const [draftStopsState, setDraftStopsState] = useState<DraftStop[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const updated = formatUpdated(updatedAt);
  const when = formatWhen(startDate, endDate);
  const meta = [place, when].filter(Boolean).join(" · ");

  if (editing) {
    async function onSubmit(event: FormEvent<HTMLFormElement>) {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      setPending(true);
      setError(null);
      try {
        const saved = await onSave({
          kind: draftKind,
          title: String(form.get("title") ?? ""),
          place: String(form.get("place") ?? ""),
          startDate: String(form.get("startDate") ?? ""),
          endDate: String(form.get("endDate") ?? ""),
          body: String(form.get("body") ?? ""),
          stops: plainStops(draftStopsState),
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

    const startLabel = draftKind === "plan" ? "出发" : "日期";
    const endLabel = draftKind === "plan" ? "返回" : "结束";

    return (
      <li id={`item-${itemId}`} className="border-b border-zinc-200 py-4 last:border-b-0 dark:border-zinc-800">
        <form onSubmit={(event) => void onSubmit(event)} className="flex flex-col gap-2">
          <KindToggle value={draftKind} onChange={setDraftKind} />
          <input
            name="title"
            defaultValue={title}
            required
            maxLength={200}
            aria-label="标题"
            className={fieldClass}
          />
          <input
            name="place"
            defaultValue={place}
            maxLength={80}
            aria-label="地点"
            placeholder="地点"
            className={fieldClass}
          />
          <div className="flex flex-col gap-2 sm:flex-row">
            <label className="flex min-w-0 flex-1 flex-col gap-1 text-xs text-zinc-500">
              {startLabel}
              <input name="startDate" type="date" defaultValue={startDate ?? ""} className={dateClass} />
            </label>
            <label className="flex min-w-0 flex-1 flex-col gap-1 text-xs text-zinc-500">
              {endLabel}
              <input name="endDate" type="date" defaultValue={endDate ?? ""} className={dateClass} />
            </label>
          </div>
          <StopEditor stops={draftStopsState} onChange={setDraftStopsState} />
          <textarea
            name="body"
            defaultValue={body}
            maxLength={8000}
            rows={6}
            aria-label="内容"
            className={fieldClass}
          />
          <div className="flex gap-3">
            <button type="submit" disabled={pending} className="text-sm">
              保存
            </button>
            <button
              type="button"
              onClick={() => {
                setDraftKind(kind);
                setDraftStopsState(draftStops(stops));
                setEditing(false);
                setError(null);
              }}
              className="text-sm text-zinc-500"
            >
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
          onClick={() => {
            setDraftKind(kind);
            setDraftStopsState(draftStops(stops));
            setEditing(true);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              setDraftKind(kind);
              setDraftStopsState(draftStops(stops));
              setEditing(true);
            }
          }}
          className="min-w-0 flex-1 cursor-pointer text-left"
        >
          <span className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-full px-2 py-0.5 text-xs ${
                kind === "plan"
                  ? "bg-amber-100 text-amber-900 dark:bg-amber-950/70 dark:text-amber-200"
                  : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300"
              }`}
            >
              {guideKindLabel[kind]}
            </span>
            <span className="truncate text-sm">{title}</span>
          </span>
          {meta ? <span className="mt-1 block text-xs text-zinc-500">{meta}</span> : null}
          <RouteLine stops={stops} />
          {body ? (
            <span className="mt-2 block whitespace-pre-wrap text-sm text-zinc-600 dark:text-zinc-400">{body}</span>
          ) : null}
        </div>
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            if (!window.confirm("删除这条笔记？")) {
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
