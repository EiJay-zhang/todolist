const { request, saveSession, wxCode } = require("../../utils/api");

Page({
  data: {
    mode: "login",
    email: "",
    password: "",
    confirm: "",
    code: "",
    error: "",
    recoveryCode: "",
    needBind: false,
  },
  onShow() {
    if (getApp().globalData.token) {
      wx.switchTab({ url: "/pages/todos/index" });
    }
  },
  setMode(event) {
    this.setData({ mode: event.currentTarget.dataset.mode, error: "", recoveryCode: "" });
  },
  onEmail(event) {
    this.setData({ email: event.detail.value });
  },
  onPassword(event) {
    this.setData({ password: event.detail.value });
  },
  onConfirm(event) {
    this.setData({ confirm: event.detail.value });
  },
  onCode(event) {
    this.setData({ code: event.detail.value });
  },
  enter() {
    wx.switchTab({ url: "/pages/todos/index" });
  },
  async afterAuth(payload) {
    saveSession(payload.token, payload.email || this.data.email);
    if (payload.recoveryCode) {
      this.setData({ recoveryCode: payload.recoveryCode, error: "" });
      return;
    }
    this.enter();
  },
  async submit() {
    this.setData({ error: "" });
    try {
      if (this.data.needBind) {
        const code = await wxCode();
        if (this.data.mode === "setup") {
          const payload = await request("/api/auth/wechat/setup", {
            method: "POST",
            data: {
              code,
              email: this.data.email,
              password: this.data.password,
              confirm: this.data.confirm,
            },
          });
          await this.afterAuth(payload);
          return;
        }
        const payload = await request("/api/auth/wechat/bind", {
          method: "POST",
          data: { code, email: this.data.email, password: this.data.password },
        });
        await this.afterAuth(payload);
        return;
      }
      if (this.data.mode === "setup") {
        const payload = await request("/api/auth/setup", {
          method: "POST",
          data: {
            email: this.data.email,
            password: this.data.password,
            confirm: this.data.confirm,
          },
        });
        await this.afterAuth(payload);
        return;
      }
      if (this.data.mode === "recover") {
        const payload = await request("/api/auth/recover", {
          method: "POST",
          data: {
            email: this.data.email,
            code: this.data.code,
            password: this.data.password,
            confirm: this.data.confirm,
          },
        });
        await this.afterAuth(payload);
        return;
      }
      const payload = await request("/api/auth/login", {
        method: "POST",
        data: { email: this.data.email, password: this.data.password },
      });
      saveSession(payload.token, this.data.email);
      const session = await request("/api/auth/session");
      await this.afterAuth({ token: payload.token, email: session.email || this.data.email });
    } catch (error) {
      this.setData({ error: error.message || "登录失败" });
    }
  },
  async wechatLogin() {
    this.setData({ error: "" });
    try {
      const code = await wxCode();
      const payload = await request("/api/auth/wechat", { method: "POST", data: { code } });
      if (payload.needBind) {
        this.setData({ needBind: true });
        return;
      }
      await this.afterAuth(payload);
    } catch (error) {
      this.setData({ error: error.message || "微信登录失败" });
    }
  },
});
