const { requireLogin } = require("../../utils/api");

Page({
  onShow() {
    requireLogin();
  },
  goMemos() {
    wx.navigateTo({ url: "/pages/memos/index" });
  },
  goNotes() {
    wx.navigateTo({ url: "/pages/notes/index" });
  },
  goDiaries() {
    wx.navigateTo({ url: "/pages/diaries/index" });
  },
  goGuides() {
    wx.navigateTo({ url: "/pages/guides/index" });
  },
  goDays() {
    wx.navigateTo({ url: "/pages/days/index" });
  },
  goSearch() {
    wx.navigateTo({ url: "/pages/search/index" });
  },
});
