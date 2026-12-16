import type { MoodId } from "@/lib/moods";

export type DiaryItem = {
  id: string;
  mood: MoodId;
  date: string;
  body: string;
  createdAt: string;
};
