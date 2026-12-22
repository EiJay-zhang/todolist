function app() {
  return getApp();
}

function saveSession(token, email) {
  const current = app();
  current.globalData.token = token || "";
  current.globalData.email = email || "";
  wx.setStorageSync("token", current.globalData.token);
  wx.setStorageSync("email", current.globalData.email);
}

function clearSession() {
  saveSession("", "");
}

function request(path, options) {
  const current = app();
  const opts = options || {};
  if (!current.globalData.apiBase) {
    return Promise.reject(new Error("先在 config.js 里填写接口地址"));
  }
  return new Promise((resolve, reject) => {
    wx.request({
      url: `${current.globalData.apiBase}${path}`,
      method: opts.method || "GET",
      data: opts.data,
      header: {
        "content-type": "application/json",
        "X-Client": "miniprogram",
        Authorization: current.globalData.token ? `Bearer ${current.globalData.token}` : "",
      },
      success(res) {
        const payload = res.data || {};
        if (res.statusCode === 401) {
          clearSession();
          wx.reLaunch({ url: "/pages/login/index" });
          reject(new Error(payload.error || "请先登录"));
          return;
        }
        if (res.statusCode >= 400) {
          reject(new Error(payload.error || "请求失败"));
          return;
        }
        resolve(payload);
      },
      fail() {
        reject(new Error("连不上服务器"));
      },
    });
  });
}

function requireLogin() {
  if (!app().globalData.token) {
    wx.reLaunch({ url: "/pages/login/index" });
    return false;
  }
  return true;
}

function wxCode() {
  return new Promise((resolve, reject) => {
    wx.login({
      success(res) {
        if (res.code) {
          resolve(res.code);
          return;
        }
        reject(new Error("微信登录失败"));
      },
      fail() {
        reject(new Error("微信登录失败"));
      },
    });
  });
}

module.exports = {
  request,
  saveSession,
  clearSession,
  requireLogin,
  wxCode,
};
