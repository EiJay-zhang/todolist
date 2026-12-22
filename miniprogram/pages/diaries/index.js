const { request, requireLogin } = require("../../utils/api");
const { todayIso } = require("../../utils/format");

const moodLabel = {
  glad: "开心",
  calm: "平静",
  okay: "一般",
  tired: "累",
  down: "难过",
  annoyed: "烦躁",
};

Page({
  data: {
    mood: "calm",
    date: todayIso(),
    body: "",
    editingId: "",
    diaries: [],
    error: "",
  },
  onShow() {
    if (!requireLogin()) {
      return;
    }
    this.load();
  },
  onMood(event) {
    this.setData({ mood: event.currentTarget.dataset.value });
  },
  onDate(event) {
    this.setData({ date: event.detail.value });
  },
  onBody(event) {
    this.setData({ body: event.detail.value });
  },
  async load() {
    try {
      const payload = await request("/api/diaries");
      const diaries = (payload.diaries || []).map((item) => ({
        ...item,
        moodLabel: moodLabel[item.mood] || item.mood,
      }));
      this.setData({ diaries, error: "" });
    } catch (error) {
      this.setData({ error: error.message || "加载失败" });
    }
  },
  edit(event) {
    const diary = this.data.diaries.find((item) => item.id === event.currentTarget.dataset.id);
    if (!diary) {
      return;
    }
    this.setData({ editingId: diary.id, mood: diary.mood, date: diary.date, body: diary.body });
  },
  async save() {
    const data = { mood: this.data.mood, date: this.data.date, body: this.data.body };
    try {
      if (this.data.editingId) {
        await request(`/api/diaries/${this.data.editingId}`, { method: "PATCH", data });
      } else {
        await request("/api/diaries", { method: "POST", data });
      }
      this.setData({ body: "", editingId: "", date: todayIso(), mood: "calm" });
      this.load();
    } catch (error) {
      this.setData({ error: error.message || "没有保存" });
    }
  },
  async remove(event) {
    try {
      await request(`/api/diaries/${event.currentTarget.dataset.id}`, { method: "DELETE" });
      this.load();
    } catch (error) {
      this.setData({ error: error.message || "没有删掉" });
    }
  },
});
