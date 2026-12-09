import { unstable_rethrow } from "next/navigation";
import { loadSignedInUser, type CurrentUser } from "@/lib/auth";
import { anniversaryLabel, formatDateUTC, nextAnniversary } from "@/lib/dates";
import { prisma } from "@/lib/db";

export type AnniversaryItem = {
  id: string;
  title: string;
  date: string;
  daysUntil: number;
  label: string;
};

export async function loadAnniversaries(
  today: string,
): Promise<{ ok: true; user: CurrentUser; anniversaries: AnniversaryItem[] } | { ok: false }> {
  const signedIn = await loadSignedInUser();
  if (!signedIn.ok) {
    return { ok: false };
  }

  try {
    const rows = await prisma.anniversary.findMany({
      where: { userId: signedIn.user.id },
      select: { id: true, title: true, date: true },
    });
    const anniversaries = rows
      .map((row) => {
        const date = formatDateUTC(row.date);
        return {
          id: row.id,
          title: row.title,
          date,
          daysUntil: nextAnniversary(date, today).daysUntil,
          label: anniversaryLabel(date, today),
        };
      })
      .sort((left, right) => left.daysUntil - right.daysUntil || left.title.localeCompare(right.title, "zh"));

    return { ok: true, user: signedIn.user, anniversaries };
  } catch (error) {
    unstable_rethrow(error);
    return { ok: false };
  }
}
