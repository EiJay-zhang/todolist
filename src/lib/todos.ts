export const urgencies = [
  { id: "normal", label: "普通" },
  { id: "high", label: "较急" },
  { id: "urgent", label: "紧急" },
] as const;

export type Urgency = (typeof urgencies)[number]["id"];

export const urgencyTone: Record<Urgency, { badge: string; row: string; edge: string; dot: string }> = {
  normal: {
    badge: "border-zinc-300 bg-zinc-100 text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
    row: "border-l-zinc-300 dark:border-l-zinc-600",
    edge: "border-l-zinc-300 dark:border-l-zinc-600",
    dot: "bg-zinc-400",
  },
  high: {
    badge: "border-amber-300 bg-amber-100 text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200",
    row: "border-l-amber-500 bg-amber-50/90 dark:border-l-amber-400 dark:bg-amber-950/40",
    edge: "border-l-amber-400",
    dot: "bg-amber-500",
  },
  urgent: {
    badge: "border-rose-300 bg-rose-100 text-rose-800 dark:border-rose-700 dark:bg-rose-950 dark:text-rose-200",
    row: "border-l-rose-500 bg-rose-50/90 dark:border-l-rose-400 dark:bg-rose-950/40",
    edge: "border-l-rose-400",
    dot: "bg-rose-500",
  },
};

export type TodoItem = {
  id: string;
  title: string;
  done: boolean;
  dueDate: string | null;
  dueTime: string | null;
  urgency: Urgency;
};
