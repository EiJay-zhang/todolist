"use client";

import type { GuideStop } from "@/lib/guides";

const fieldClass =
  "w-full rounded-xl border border-zinc-200 bg-white/90 px-3 py-2 text-sm shadow-sm outline-none transition focus:border-zinc-400 focus:ring-4 focus:ring-zinc-200/80 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-50 dark:focus:ring-zinc-800";

export type DraftStop = GuideStop & { id: string };

export function blankStop(): DraftStop {
  return { id: crypto.randomUUID(), name: "", time: "", via: "" };
}

export function draftStops(stops: GuideStop[]): DraftStop[] {
  return stops.map((stop) => ({
    id: crypto.randomUUID(),
    name: stop.name,
    time: stop.time,
    via: stop.via,
  }));
}

export function plainStops(stops: DraftStop[]): GuideStop[] {
  return stops
    .map(({ name, time, via }) => ({ name, time, via }))
    .filter((stop) => stop.name.trim() || stop.time.trim() || stop.via.trim());
}

export function RouteLine({ stops }: { stops: GuideStop[] }) {
  const filled = stops.filter((stop) => stop.name.trim());
  if (filled.length === 0) {
    return null;
  }
  return (
    <ol className="mt-3" aria-label="动线">
      {filled.map((stop, index) => {
        const last = index === filled.length - 1;
        const via = last ? "" : filled[index + 1]?.via.trim() ?? "";
        return (
          <li key={`${index}-${stop.name}`} className="flex gap-3">
            <div className="flex flex-col items-center">
              <span className="mt-1.5 size-2.5 shrink-0 rounded-full bg-zinc-400 dark:bg-zinc-500" />
              {last ? null : <span className="my-1 w-px flex-1 bg-zinc-300 dark:bg-zinc-600" />}
            </div>
            <div className={last ? "min-w-0" : "min-w-0 pb-2"}>
              <p className="text-sm leading-5 text-zinc-800 dark:text-zinc-200">
                {stop.time ? (
                  <span className="mr-2 tabular-nums text-zinc-500">{stop.time}</span>
                ) : null}
                {stop.name}
              </p>
              {via ? <p className="py-1 text-xs text-zinc-500">{via}</p> : last ? null : <span className="block h-3" />}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function StopEditor({
  stops,
  onChange,
}: {
  stops: DraftStop[];
  onChange: (stops: DraftStop[]) => void;
}) {
  function update(id: string, patch: Partial<GuideStop>) {
    onChange(stops.map((stop) => (stop.id === id ? { ...stop, ...patch } : stop)));
  }

  function move(index: number, delta: number) {
    const next = index + delta;
    if (next < 0 || next >= stops.length) {
      return;
    }
    const copy = stops.slice();
    const [item] = copy.splice(index, 1);
    copy.splice(next, 0, item);
    onChange(copy);
  }

  return (
    <div className="rounded-2xl border border-zinc-200 px-3 py-3 dark:border-zinc-800">
      <p className="text-xs text-zinc-500">动线</p>
      {stops.length > 0 ? (
        <ol className="mt-2" aria-label="编辑动线">
          {stops.map((stop, index) => {
            const last = index === stops.length - 1;
            return (
              <li key={stop.id} className="flex gap-3">
                <div className="flex flex-col items-center">
                  {index > 0 ? <span className="h-3 w-px bg-zinc-300 dark:bg-zinc-600" /> : null}
                  <span className="size-2.5 shrink-0 rounded-full bg-zinc-400 dark:bg-zinc-500" />
                  {last ? null : <span className="my-1 w-px flex-1 bg-zinc-300 dark:bg-zinc-600" />}
                </div>
                <div className={last ? "min-w-0 flex-1" : "min-w-0 flex-1 pb-2"}>
                  {index > 0 ? (
                    <label className="mb-1 flex flex-col gap-1 text-xs text-zinc-500">
                      出行方式
                      <input
                        value={stop.via}
                        maxLength={80}
                        aria-label={`第 ${index} 站到第 ${index + 1} 站的出行方式`}
                        placeholder="例如岚电、步行"
                        onChange={(event) => update(stop.id, { via: event.target.value })}
                        className={fieldClass}
                      />
                    </label>
                  ) : null}
                  <div className="flex flex-wrap items-end gap-2">
                    <label className="flex flex-col gap-1 text-xs text-zinc-500">
                      时间
                      <input
                        type="time"
                        value={stop.time}
                        aria-label={`第 ${index + 1} 站时间`}
                        onChange={(event) => update(stop.id, { time: event.target.value })}
                        className={`${fieldClass} w-[7.5rem]`}
                      />
                    </label>
                    <label className="flex min-w-0 flex-1 flex-col gap-1 text-xs text-zinc-500">
                      地方
                      <input
                        value={stop.name}
                        maxLength={80}
                        aria-label={`第 ${index + 1} 站地方`}
                        placeholder="例如岚山"
                        onChange={(event) => update(stop.id, { name: event.target.value })}
                        className={fieldClass}
                      />
                    </label>
                    <button
                      type="button"
                      disabled={index === 0}
                      onClick={() => move(index, -1)}
                      className="text-xs text-zinc-500 disabled:opacity-40"
                    >
                      上移
                    </button>
                    <button
                      type="button"
                      disabled={last}
                      onClick={() => move(index, 1)}
                      className="text-xs text-zinc-500 disabled:opacity-40"
                    >
                      下移
                    </button>
                    <button
                      type="button"
                      onClick={() => onChange(stops.filter((item) => item.id !== stop.id))}
                      className="text-xs text-zinc-500 hover:text-rose-700"
                    >
                      移除
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="mt-1 text-xs text-zinc-500">每一站写时间和地方，两站之间写出行方式。</p>
      )}
      <button
        type="button"
        disabled={stops.length >= 30}
        onClick={() => onChange([...stops, blankStop()])}
        className="mt-2 text-sm text-zinc-600 hover:text-zinc-950 disabled:opacity-40 dark:text-zinc-400 dark:hover:text-zinc-50"
      >
        加一站
      </button>
    </div>
  );
}
