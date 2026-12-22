const { request, requireLogin } = require("../../utils/api");
const { todayIso } = require("../../utils/format");

const paths = {
  anniversary: "/api/anniversaries",
  countdown: "/api/countdowns",
  span: "/api/spans",
};

Page({
  data: {
    section: "anniversary",
    title: "",
    date: todayIso(),
    startDate: todayIso(),
    endDate: todayIso(),
    items: [],
    error: "",
  },
  onShow() {
    if (!requireLogin()) {
      return;
    }
    this.load();
  },
  onSection(event) {
    this.setData({ section: event.currentTarget.dataset.value, title: "" }, () => this.load());
  },
  onTitle(event) {
    this.setData({ title: event.detail.value });
  },
  onDate(event) {
    this.setData({ date: event.detail.value });
  },
  onStart(event) {
    this.setData({ startDate: event.detail.value });
  },
  onEnd(event) {
    this.setData({ endDate: event.detail.value });
  },
  async load() {
    try {
      const payload = await request(paths[this.data.section]);
      const key = this.data.section === "anniversary" ? "anniversaries" : this.data.section === "countdown" ? "countdowns" : "spans";
      this.setData({ items: payload[key] || [], error: "" });
    } catch (error) {
      this.setData({ error: error.message || "加载失败" });
    }
  },
  async save() {
    const data =
      this.data.section === "span"
        ? { title: this.data.title, startDate: this.data.startDate, endDate: this.data.endDate }
        : { title: this.data.title, date: this.data.date };
    try {
      await request(paths[this.data.section], { method: "POST", data });
      this.setData({ title: "" });
      this.load();
    } catch (error) {
      this.setData({ error: error.message || "没有记下" });
    }
  },
  async remove(event) {
    try {
      await request(`${paths[this.data.section]}/${event.currentTarget.dataset.id}`, { method: "DELETE" });
      this.load();
    } catch (error) {
      this.setData({ error: error.message || "没有删掉" });
    }
  },
});
