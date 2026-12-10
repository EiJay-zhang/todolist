export type GuideKind = "guide" | "plan";

export type GuideStop = {
  name: string;
  time: string;
  via: string;
};

export type GuideItem = {
  id: string;
  kind: GuideKind;
  title: string;
  place: string;
  startDate: string | null;
  endDate: string | null;
  body: string;
  stops: GuideStop[];
  updatedAt: string;
};

export const guideKindLabel: Record<GuideKind, string> = {
  guide: "攻略",
  plan: "计划",
};
