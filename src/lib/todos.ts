import { unstable_rethrow } from "next/navigation";
import { loadSignedInUser, type CurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatDateUTC } from "@/lib/dates";

export type TodoItem = {
  id: string;
  title: string;
  done: boolean;
  dueDate: string | null;
};

export async function loadTodos(): Promise<
  { ok: true; user: CurrentUser; todos: TodoItem[] } | { ok: false }
> {
  const signedIn = await loadSignedInUser();
  if (!signedIn.ok) {
    return { ok: false };
  }

  try {
    const rows = await prisma.todo.findMany({
      where: { userId: signedIn.user.id },
      orderBy: [{ done: "asc" }, { createdAt: "desc" }],
      select: { id: true, title: true, done: true, dueDate: true },
    });
    return {
      ok: true,
      user: signedIn.user,
      todos: rows.map((row) => ({
        id: row.id,
        title: row.title,
        done: row.done,
        dueDate: row.dueDate ? formatDateUTC(row.dueDate) : null,
      })),
    };
  } catch (error) {
    unstable_rethrow(error);
    return { ok: false };
  }
}
