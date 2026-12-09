"use client";

import { useState } from "react";
import { deleteTodo, updateTodo } from "@/app/actions/todos";

export function TodoTitle({
  id,
  title,
  done,
}: {
  id: string;
  title: string;
  done: boolean;
}) {
  const [editing, setEditing] = useState(false);

  if (!editing) {
    return (
      <button
        type="button"
        onClick={() => setEditing(true)}
        className={`w-full truncate text-left text-sm ${
          done ? "text-zinc-400 line-through" : "text-zinc-950 dark:text-zinc-50"
        }`}
      >
        {title}
      </button>
    );
  }

  return (
    <form
      action={updateTodo}
      onSubmit={() => setEditing(false)}
      className="flex min-w-0 flex-1 gap-2"
    >
      <input type="hidden" name="id" value={id} />
      <input
        name="title"
        defaultValue={title}
        required
        maxLength={200}
        autoFocus
        aria-label="待办标题"
        className="min-w-0 flex-1 rounded-md border border-zinc-200 bg-white px-2 py-1 text-sm outline-none focus:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-950"
      />
      <button type="submit" className="text-sm text-zinc-950 dark:text-zinc-50">
        保存
      </button>
      <button
        type="button"
        onClick={() => setEditing(false)}
        className="text-sm text-zinc-500"
      >
        取消
      </button>
    </form>
  );
}

export function DeleteTodoButton({ id }: { id: string }) {
  return (
    <form
      action={deleteTodo}
      onSubmit={(event) => {
        if (!window.confirm("删除这条待办？")) {
          event.preventDefault();
        }
      }}
    >
      <input type="hidden" name="id" value={id} />
      <button type="submit" className="text-sm text-zinc-500 hover:text-rose-700">
        删除
      </button>
    </form>
  );
}
