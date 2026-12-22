const { request, requireLogin } = require("../../utils/api");

Page({
  data: { q: "", results: [], error: "" },
  onShow() {
    requireLogin();
  },
  onQuery(event) {
    this.setData({ q: event.detail.value });
  },
  async search() {
    try {
      const payload = await request(`/api/search?q=${encodeURIComponent(this.data.q)}`);
      const results = [];
      (payload.todos || []).forEach((item) => results.push({ key: `t-${item.id}`, title: item.title, kind: "待办", url: "/pages/todos/index" }));
      (payload.memos || []).forEach((item) => results.push({ key: `m-${item.id}`, title: item.title, kind: "备忘录", url: "/pages/memos/index" }));
      (payload.notes || []).forEach((item) => results.push({ key: `n-${item.id}`, title: item.title, kind: "随记", url: `/pages/note/index?id=${item.id}` }));
      (payload.diaries || []).forEach((item) => results.push({ key: `d-${item.id}`, title: item.excerpt, kind: "日记", url: "/pages/diaries/index" }));
      (payload.guides || []).forEach((item) => results.push({ key: `g-${item.id}`, title: item.title, kind: "攻略", url: "/pages/guides/index" }));
      (payload.ledger || []).forEach((item) => results.push({ key: `l-${item.id}`, title: item.category, kind: "记账", url: "/pages/ledger/index" }));
      (payload.anniversaries || []).forEach((item) => results.push({ key: `a-${item.id}`, title: item.title, kind: "纪念日", url: "/pages/days/index" }));
      (payload.countdowns || []).forEach((item) => results.push({ key: `c-${item.id}`, title: item.title, kind: "倒计时", url: "/pages/days/index" }));
      (payload.spans || []).forEach((item) => results.push({ key: `s-${item.id}`, title: item.title, kind: "跨度", url: "/pages/days/index" }));
      this.setData({ results, error: "" });
    } catch (error) {
      this.setData({ error: error.message || "没有找到" });
    }
  },
  open(event) {
    const url = event.currentTarget.dataset.url;
    if (url.indexOf("/pages/todos/") === 0 || url.indexOf("/pages/ledger/") === 0) {
      wx.switchTab({ url });
      return;
    }
    wx.navigateTo({ url });
  },
});
