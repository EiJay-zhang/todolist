"use client";

import { useState } from "react";
import { deleteAnniversary, updateAnniversary } from "@/app/actions/anniversaries";

export function AnniversaryRow({
  id,
  title,
  date,
  label,
}: {
  id: string;
  title: string;
  date: string;
  label: string;
}) {
  const [editing, setEditing] = useState(false);

  if (editing) {
    return (
      <li className="py-3">
        <form
          action={updateAnniversary}
          onSubmit={() => setEditing(false)}
          className="flex flex-col gap-2 sm:flex-row sm:items-center"
        >
          <input type="hidden" name="id" value={id} />
          <input
            name="title"
            defaultValue={title}
            required
            maxLength={200}
            aria-label="纪念日名称"
            className="min-w-0 flex-1 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-950"
          />
          <input
            name="date"
            type="date"
            defaultValue={date}
            required
            aria-label="纪念日日期"
            className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-950"
          />
          <div className="flex gap-3">
            <button type="submit" className="text-sm">
              保存
            </button>
            <button type="button" onClick={() => setEditing(false)} className="text-sm text-zinc-500">
              取消
            </button>
          </div>
        </form>
      </li>
    );
  }

  return (
    <li className="flex items-center gap-3 py-3">
      <div className="min-w-0 flex-1">
        <button type="button" onClick={() => setEditing(true)} className="truncate text-left text-sm">
          {title}
        </button>
        <p className="text-sm text-zinc-500">
          {date} · {label}
        </p>
      </div>
      <form
        action={deleteAnniversary}
        onSubmit={(event) => {
          if (!window.confirm("删除这个纪念日？")) {
            event.preventDefault();
          }
        }}
      >
        <input type="hidden" name="id" value={id} />
        <button type="submit" className="text-sm text-zinc-500 hover:text-rose-700">
          删除
        </button>
      </form>
    </li>
  );
}
