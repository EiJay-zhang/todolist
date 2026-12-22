const config = require("./config");

App({
  globalData: {
    apiBase: config.apiBase.replace(/\/$/, ""),
    token: "",
    email: "",
  },
  onLaunch() {
    this.globalData.token = wx.getStorageSync("token") || "";
    this.globalData.email = wx.getStorageSync("email") || "";
  },
});
