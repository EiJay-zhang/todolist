const { request, requireLogin } = require("../../utils/api");

Page({
  data: { notes: [], error: "" },
  onShow() {
    if (!requireLogin()) {
      return;
    }
    this.load();
  },
  async load() {
    try {
      const payload = await request("/api/notes");
      this.setData({ notes: payload.notes || [], error: "" });
    } catch (error) {
      this.setData({ error: error.message || "加载失败" });
    }
  },
  create() {
    wx.navigateTo({ url: "/pages/note/index" });
  },
  open(event) {
    wx.navigateTo({ url: `/pages/note/index?id=${event.currentTarget.dataset.id}` });
  },
});
