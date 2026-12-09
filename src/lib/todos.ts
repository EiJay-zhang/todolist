import { prisma } from "@/lib/db";
import { formatDateUTC } from "@/lib/dates";

export type TodoItem = {
  id: string;
  title: string;
  done: boolean;
  dueDate: string | null;
};

type TodoRow = {
  id: string;
  title: string;
  done: boolean;
  dueDate: Date | null;
};

const todoSelect = {
  id: true,
  title: true,
  done: true,
  dueDate: true,
} as const;

export function presentTodo(row: TodoRow): TodoItem {
  return {
    id: row.id,
    title: row.title,
    done: row.done,
    dueDate: row.dueDate ? formatDateUTC(row.dueDate) : null,
  };
}

export async function listTodos(userId: string): Promise<TodoItem[]> {
  const rows = await prisma.todo.findMany({
    where: { userId },
    orderBy: [{ done: "asc" }, { createdAt: "desc" }],
    select: todoSelect,
  });
  return rows.map(presentTodo);
}

export async function createTodoRecord(
  userId: string,
  input: { title: string; dueDate: Date | null },
): Promise<TodoItem> {
  const row = await prisma.todo.create({
    data: { title: input.title, dueDate: input.dueDate, userId },
    select: todoSelect,
  });
  return presentTodo(row);
}

export async function updateTodoRecord(
  userId: string,
  id: string,
  input: { title?: string; done?: boolean },
): Promise<TodoItem | null> {
  const existing = await prisma.todo.findFirst({
    where: { id, userId },
    select: { id: true },
  });
  if (!existing) {
    return null;
  }

  const row = await prisma.todo.update({
    where: { id },
    data: input,
    select: todoSelect,
  });
  return presentTodo(row);
}

export async function deleteTodoRecord(userId: string, id: string): Promise<boolean> {
  const result = await prisma.todo.deleteMany({ where: { id, userId } });
  return result.count > 0;
}
