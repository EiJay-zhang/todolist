"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AppFrame } from "@/components/app-frame";
import { ScrollToHash } from "@/components/scroll-to-hash";
import { GuideRow, type GuideDraft } from "@/components/guide-row";
import { StopEditor, plainStops, type DraftStop } from "@/components/guide-route";
import { useQuery } from "@/components/use-query";
import { api, errorMessage } from "@/lib/client-api";
import { guideKindLabel, type GuideItem, type GuideKind } from "@/lib/guides";

type SessionResponse = { email: string | null };
type GuideResponse = { guides: GuideItem[] };
type Filter = "all" | GuideKind;

const filters: { id: Filter; label: string }[] = [
  { id: "all", label: "全部" },
  { id: "guide", label: "攻略" },
  { id: "plan", label: "计划" },
];

const fieldClass =
  "w-full rounded-xl border border-zinc-200 bg-white/90 px-3 py-2 text-sm shadow-sm outline-none transition focus:border-zinc-400 focus:ring-4 focus:ring-zinc-200/80 dark:border-zinc-800 dark:bg-zinc-950 dark:focus:ring-zinc-800";

const dateClass =
  "rounded-xl border border-zinc-200 bg-white/90 px-3 py-2 text-sm text-zinc-950 shadow-sm outline-none transition focus:border-zinc-400 focus:ring-4 focus:ring-zinc-200/80 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-50 dark:focus:ring-zinc-800";

function toPayload(input: GuideDraft) {
  return {
    kind: input.kind,
    title: input.title,
    place: input.place,
    startDate: input.startDate || null,
    endDate: input.endDate || null,
    body: input.body,
    stops: input.stops,
  };
}

export function GuideScreen({ embedded = false }: { embedded?: boolean }) {
  const router = useRouter();
  const session = useQuery<SessionResponse>("/api/auth/session");
  const guides = useQuery<GuideResponse>("/api/guides");
  const [filter, setFilter] = useState<Filter>("all");
  const [draftKind, setDraftKind] = useState<GuideKind>("guide");
  const [draftStops, setDraftStops] = useState<DraftStop[]>([]);
  const [actionError, setActionError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const kind: GuideKind = filter === "all" ? draftKind : filter;

  useEffect(() => {
    if (!embedded && session.data && !session.data.email) {
      router.push("/login");
    }
  }, [embedded, router, session.data]);

  async function change(task: () => Promise<void>) {
    setActionError(null);
    try {
      await task();
      await guides.reload();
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
    setPending(true);
    const created = await change(() =>
      api("/api/guides", {
        method: "POST",
        body: JSON.stringify(
          toPayload({
            kind,
            title: String(payload.get("title") ?? ""),
            place: String(payload.get("place") ?? ""),
            startDate: String(payload.get("startDate") ?? ""),
            endDate: String(payload.get("endDate") ?? ""),
            body: String(payload.get("body") ?? ""),
            stops: plainStops(draftStops),
          }),
        ),
      }),
    );
    setPending(false);
    if (created) {
      form.reset();
      setDraftStops([]);
    }
  }

  const loadError =
    (!embedded && session.error && !session.data && session.error) ||
    (guides.error && !guides.data && guides.error) ||
    null;
  if (loadError) {
    return <p className="text-sm text-rose-700 dark:text-rose-400">{loadError}</p>;
  }
  if ((!embedded && !session.data?.email) || !guides.data) {
    return <p className="text-sm text-zinc-500">加载中…</p>;
  }

  const visible = guides.data.guides.filter((item) => filter === "all" || item.kind === filter);
  const startLabel = kind === "plan" ? "出发" : "日期";
  const endLabel = kind === "plan" ? "返回" : "结束";

  const body = (
    <>
      <ScrollToHash ready />
      <p className="mb-4 text-sm text-zinc-500">
        攻略记下路过的地方，计划排好接下来要去的行程。动线里每一站写时间和地方，两站之间写出行方式。
      </p>
      <nav className="mb-4 flex flex-wrap gap-1 rounded-full bg-zinc-100 p-1 dark:bg-zinc-950/60" aria-label="笔记分类">
        {filters.map((item) => {
          const current = filter === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={current}
              onClick={() => setFilter(item.id)}
              className={`rounded-full px-3 py-1.5 text-sm transition ${
                current
                  ? "bg-white font-medium text-zinc-950 shadow-sm dark:bg-zinc-50 dark:text-zinc-950"
                  : "text-zinc-600 hover:bg-white/70 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-50"
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
      <form onSubmit={(event) => void onSubmit(event)} className="flex flex-col gap-2">
        {filter === "all" ? (
          <div className="flex w-fit gap-1 rounded-full bg-zinc-100 p-1 dark:bg-zinc-950/60" role="group" aria-label="类型">
            {(["guide", "plan"] as const).map((item) => {
              const current = draftKind === item;
              return (
                <button
                  key={item}
                  type="button"
                  aria-pressed={current}
                  onClick={() => setDraftKind(item)}
                  className={`rounded-full px-3 py-1 text-sm transition ${
                    current
                      ? "bg-white font-medium text-zinc-950 shadow-sm dark:bg-zinc-50 dark:text-zinc-950"
                      : "text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-50"
                  }`}
                >
                  {guideKindLabel[item]}
                </button>
              );
            })}
          </div>
        ) : null}
        <label htmlFor="guide-title" className="sr-only">
          标题
        </label>
        <input id="guide-title" name="title" required maxLength={200} placeholder="标题" className={fieldClass} />
        <label htmlFor="guide-place" className="sr-only">
          地点
        </label>
        <input id="guide-place" name="place" maxLength={80} placeholder="地点，例如京都" className={fieldClass} />
        <div className="flex flex-col gap-2 sm:flex-row">
          <label htmlFor="guide-start" className="flex min-w-0 flex-1 flex-col gap-1 text-xs text-zinc-500">
            {startLabel}
            <input id="guide-start" name="startDate" type="date" className={dateClass} />
          </label>
          <label htmlFor="guide-end" className="flex min-w-0 flex-1 flex-col gap-1 text-xs text-zinc-500">
            {endLabel}
            <input id="guide-end" name="endDate" type="date" className={dateClass} />
          </label>
        </div>
        <StopEditor stops={draftStops} onChange={setDraftStops} />
        <label htmlFor="guide-body" className="sr-only">
          内容
        </label>
        <textarea
          id="guide-body"
          name="body"
          maxLength={8000}
          rows={4}
          placeholder="行程、交通、吃什么"
          className={fieldClass}
        />
        <div>
          <button
            type="submit"
            disabled={pending}
            className="rounded-xl bg-zinc-950 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-zinc-800 disabled:opacity-60 dark:bg-zinc-50 dark:text-zinc-950 dark:hover:bg-white"
          >
            添加
          </button>
        </div>
      </form>
      {actionError ? <p className="mt-3 text-sm text-rose-700 dark:text-rose-400">{actionError}</p> : null}
      {visible.length === 0 ? (
        <p className="mt-8 text-sm text-zinc-500">{filter === "all" ? "还没有攻略笔记。" : "这一类还是空的。"}</p>
      ) : (
        <ul className="mt-8 overflow-hidden rounded-2xl border border-zinc-200 bg-white/60 px-4 dark:border-zinc-800 dark:bg-zinc-950/40">
          {visible.map((item) => (
            <GuideRow
              key={item.id}
              itemId={item.id}
              kind={item.kind}
              title={item.title}
              place={item.place}
              startDate={item.startDate}
              endDate={item.endDate}
              body={item.body}
              stops={item.stops}
              updatedAt={item.updatedAt}
              onSave={(input) =>
                change(() =>
                  api(`/api/guides/${item.id}`, {
                    method: "PATCH",
                    body: JSON.stringify(toPayload(input)),
                  }),
                )
              }
              onDelete={() => change(() => api(`/api/guides/${item.id}`, { method: "DELETE" }))}
            />
          ))}
        </ul>
      )}
    </>
  );
  if (embedded || !session.data?.email) {
    return body;
  }
  return (
    <AppFrame email={session.data.email} title="攻略笔记" active="memo">
      {body}
    </AppFrame>
  );
}
