import { anniversaryLabel, formatDateUTC, nextAnniversary } from "@/lib/dates";
import { prisma } from "@/lib/db";

export type AnniversaryItem = {
  id: string;
  title: string;
  date: string;
  daysUntil: number;
  label: string;
};

type AnniversaryRow = {
  id: string;
  title: string;
  date: Date;
};

const anniversarySelect = {
  id: true,
  title: true,
  date: true,
} as const;

export function presentAnniversary(row: AnniversaryRow, today: string): AnniversaryItem {
  const date = formatDateUTC(row.date);
  return {
    id: row.id,
    title: row.title,
    date,
    daysUntil: nextAnniversary(date, today).daysUntil,
    label: anniversaryLabel(date, today),
  };
}

export async function listAnniversaries(
  userId: string,
  today: string,
): Promise<AnniversaryItem[]> {
  const rows = await prisma.anniversary.findMany({
    where: { userId },
    select: anniversarySelect,
  });
  return rows
    .map((row) => presentAnniversary(row, today))
    .sort(
      (left, right) =>
        left.daysUntil - right.daysUntil || left.title.localeCompare(right.title, "zh"),
    );
}

export async function createAnniversaryRecord(
  userId: string,
  input: { title: string; date: Date },
  today: string,
): Promise<AnniversaryItem> {
  const row = await prisma.anniversary.create({
    data: { title: input.title, date: input.date, userId },
    select: anniversarySelect,
  });
  return presentAnniversary(row, today);
}

export async function updateAnniversaryRecord(
  userId: string,
  id: string,
  input: { title: string; date: Date },
  today: string,
): Promise<AnniversaryItem | null> {
  const existing = await prisma.anniversary.findFirst({
    where: { id, userId },
    select: { id: true },
  });
  if (!existing) {
    return null;
  }

  const row = await prisma.anniversary.update({
    where: { id },
    data: input,
    select: anniversarySelect,
  });
  return presentAnniversary(row, today);
}

export async function deleteAnniversaryRecord(userId: string, id: string): Promise<boolean> {
  const result = await prisma.anniversary.deleteMany({ where: { id, userId } });
  return result.count > 0;
}
