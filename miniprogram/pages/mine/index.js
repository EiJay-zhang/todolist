const { request, requireLogin, clearSession, wxCode } = require("../../utils/api");

Page({
  data: {
    email: "",
    wechatBound: false,
    nextEmail: "",
    emailPassword: "",
    current: "",
    password: "",
    confirm: "",
    recoveryPassword: "",
    recoveryCode: "",
    error: "",
    message: "",
  },
  onShow() {
    if (!requireLogin()) {
      return;
    }
    this.load();
  },
  onEmail(event) {
    this.setData({ nextEmail: event.detail.value });
  },
  onEmailPassword(event) {
    this.setData({ emailPassword: event.detail.value });
  },
  onCurrent(event) {
    this.setData({ current: event.detail.value });
  },
  onPassword(event) {
    this.setData({ password: event.detail.value });
  },
  onConfirm(event) {
    this.setData({ confirm: event.detail.value });
  },
  onRecoveryPassword(event) {
    this.setData({ recoveryPassword: event.detail.value });
  },
  async load() {
    try {
      const session = await request("/api/auth/session");
      this.setData({
        email: session.email || "",
        wechatBound: Boolean(session.wechatBound),
        error: "",
      });
    } catch (error) {
      this.setData({ error: error.message || "加载失败" });
    }
  },
  async changeEmail() {
    try {
      const payload = await request("/api/auth/email", {
        method: "POST",
        data: { email: this.data.nextEmail, password: this.data.emailPassword },
      });
      getApp().globalData.email = payload.email;
      wx.setStorageSync("email", payload.email);
      this.setData({ email: payload.email, nextEmail: "", emailPassword: "", message: "邮箱已改", error: "" });
    } catch (error) {
      this.setData({ error: error.message || "没有改成" });
    }
  },
  async changePassword() {
    try {
      await request("/api/auth/password", {
        method: "POST",
        data: { current: this.data.current, password: this.data.password, confirm: this.data.confirm },
      });
      this.setData({ current: "", password: "", confirm: "", message: "密码已改", error: "" });
    } catch (error) {
      this.setData({ error: error.message || "没有改成" });
    }
  },
  async makeRecovery() {
    try {
      const payload = await request("/api/auth/recovery", {
        method: "POST",
        data: { password: this.data.recoveryPassword },
      });
      this.setData({ recoveryCode: payload.recoveryCode, recoveryPassword: "", error: "" });
    } catch (error) {
      this.setData({ error: error.message || "没有生成" });
    }
  },
  async bindWechat() {
    try {
      const code = await wxCode();
      await request("/api/auth/wechat/attach", { method: "POST", data: { code } });
      this.setData({ wechatBound: true, message: "已经绑上微信", error: "" });
    } catch (error) {
      this.setData({ error: error.message || "没有绑上" });
    }
  },
  goTheme() {
    wx.navigateTo({ url: "/pages/theme/index" });
  },
  async logout() {
    try {
      await request("/api/auth/logout", { method: "POST" });
    } catch (_error) {
      // 本地仍退出。
    }
    clearSession();
    wx.reLaunch({ url: "/pages/login/index" });
  },
});
