"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { readId, readTitle } from "@/lib/validators";

export async function createTodo(formData: FormData) {
  const user = await requireUser();
  const title = readTitle(formData.get("title"));
  if (!title) {
    return;
  }

  await prisma.todo.create({
    data: { title, userId: user.id },
  });
  revalidatePath("/");
}

export async function toggleTodo(formData: FormData) {
  const user = await requireUser();
  const id = readId(formData.get("id"));
  const todo = await prisma.todo.findFirst({
    where: { id, userId: user.id },
    select: { done: true },
  });
  if (!todo) {
    return;
  }

  await prisma.todo.update({
    where: { id },
    data: { done: !todo.done },
  });
  revalidatePath("/");
}

export async function updateTodo(formData: FormData) {
  const user = await requireUser();
  const id = readId(formData.get("id"));
  const title = readTitle(formData.get("title"));
  if (!id || !title) {
    return;
  }

  await prisma.todo.updateMany({
    where: { id, userId: user.id },
    data: { title },
  });
  revalidatePath("/");
}

export async function deleteTodo(formData: FormData) {
  const user = await requireUser();
  const id = readId(formData.get("id"));
  if (!id) {
    return;
  }

  await prisma.todo.deleteMany({
    where: { id, userId: user.id },
  });
  revalidatePath("/");
}
