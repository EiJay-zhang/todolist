import { redirect, unstable_rethrow } from "next/navigation";
import { prisma } from "@/lib/db";
import { readSession } from "@/lib/session";

export type CurrentUser = {
  id: string;
  email: string;
};

export async function getCurrentUser(): Promise<CurrentUser | null> {
  const session = await readSession();
  if (!session) {
    return null;
  }

  return prisma.user.findUnique({
    where: { id: session.userId },
    select: { id: true, email: true },
  });
}

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  return user;
}

export async function loadSignedInUser(): Promise<
  { ok: true; user: CurrentUser } | { ok: false }
> {
  try {
    return { ok: true, user: await requireUser() };
  } catch (error) {
    unstable_rethrow(error);
    return { ok: false };
  }
}
