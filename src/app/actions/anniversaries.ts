"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { readDueDate, readId, readTitle } from "@/lib/validators";

function refreshAnniversaries() {
  revalidatePath("/anniversary");
  revalidatePath("/calendar");
}

export async function createAnniversary(formData: FormData) {
  const user = await requireUser();
  const title = readTitle(formData.get("title"));
  const date = readDueDate(formData.get("date"));
  if (!title || !date) {
    return;
  }

  await prisma.anniversary.create({
    data: { title, date, userId: user.id },
  });
  refreshAnniversaries();
}

export async function updateAnniversary(formData: FormData) {
  const user = await requireUser();
  const id = readId(formData.get("id"));
  const title = readTitle(formData.get("title"));
  const date = readDueDate(formData.get("date"));
  if (!id || !title || !date) {
    return;
  }

  await prisma.anniversary.updateMany({
    where: { id, userId: user.id },
    data: { title, date },
  });
  refreshAnniversaries();
}

export async function deleteAnniversary(formData: FormData) {
  const user = await requireUser();
  const id = readId(formData.get("id"));
  if (!id) {
    return;
  }

  await prisma.anniversary.deleteMany({
    where: { id, userId: user.id },
  });
  refreshAnniversaries();
}
