export type SpanItem = {
  id: string;
  title: string;
  startDate: string;
  endDate: string;
  days: number;
  progress: number;
  phase: "upcoming" | "ongoing" | "ended";
  label: string;
};
