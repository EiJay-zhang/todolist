export const moods = [
  { id: "glad", label: "开心" },
  { id: "calm", label: "平静" },
  { id: "okay", label: "一般" },
  { id: "tired", label: "累" },
  { id: "down", label: "难过" },
  { id: "annoyed", label: "烦躁" },
] as const;

export type MoodId = (typeof moods)[number]["id"];

export type MoodItem = {
  id: string;
  mood: MoodId;
  date: string;
  note: string;
  createdAt: string;
};

export function moodLabel(id: string) {
  return moods.find((item) => item.id === id)?.label ?? id;
}
