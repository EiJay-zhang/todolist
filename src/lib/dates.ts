const WEEKDAYS = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];

export function formatDateUTC(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function formatLocalDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function formatDayLabel(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return `${year}年${month}月${day}日 ${WEEKDAYS[date.getDay()]}`;
}

export function occurrenceInYear(year: number, month: number, day: number): string {
  const lastDay = new Date(year, month, 0).getDate();
  const clamped = Math.min(day, lastDay);
  return `${year}-${String(month).padStart(2, "0")}-${String(clamped).padStart(2, "0")}`;
}

export function daysBetween(fromIso: string, toIso: string): number {
  const [fromYear, fromMonth, fromDay] = fromIso.split("-").map(Number);
  const [toYear, toMonth, toDay] = toIso.split("-").map(Number);
  const from = Date.UTC(fromYear, fromMonth - 1, fromDay);
  const to = Date.UTC(toYear, toMonth - 1, toDay);
  return Math.round((to - from) / 86_400_000);
}

export function nextAnniversary(dateIso: string, todayIso: string) {
  const [year, month, day] = dateIso.split("-").map(Number);
  let nextYear = Number(todayIso.slice(0, 4));
  let nextDate = occurrenceInYear(nextYear, month, day);
  if (nextDate < todayIso) {
    nextYear += 1;
    nextDate = occurrenceInYear(nextYear, month, day);
  }

  return {
    nextDate,
    daysUntil: daysBetween(todayIso, nextDate),
    years: nextYear - year,
  };
}

export function daysPassed(dateIso: string, todayIso: string): number {
  const passed = daysBetween(dateIso, todayIso);
  return passed > 0 ? passed : 0;
}

export function anniversaryLabel(dateIso: string, todayIso: string): string {
  const passed = daysPassed(dateIso, todayIso);
  const { daysUntil } = nextAnniversary(dateIso, todayIso);
  if (daysUntil === 0) {
    return `已过 ${passed} 天，就是今天`;
  }
  return `已过 ${passed} 天，还有 ${daysUntil} 天`;
}

export function occursOn(anniversaryDate: string, day: string): boolean {
  const [, month, date] = anniversaryDate.split("-").map(Number);
  const year = Number(day.slice(0, 4));
  return occurrenceInYear(year, month, date) === day;
}

export function monthCells(year: number, month: number): {
  iso: string;
  inMonth: boolean;
}[] {
  const first = new Date(year, month - 1, 1);
  const offset = (first.getDay() + 6) % 7;
  const start = new Date(year, month - 1, 1 - offset);
  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    return {
      iso: formatLocalDate(date),
      inMonth: date.getMonth() === month - 1,
    };
  });
}
