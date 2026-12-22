const { request, requireLogin } = require("../../utils/api");

function mimeOf(path) {
  const lower = (path || "").toLowerCase();
  if (lower.endsWith(".png")) {
    return "image/png";
  }
  if (lower.endsWith(".gif")) {
    return "image/gif";
  }
  if (lower.endsWith(".webp")) {
    return "image/webp";
  }
  return "image/jpeg";
}

function readBase64(path) {
  return new Promise((resolve, reject) => {
    wx.getFileSystemManager().readFile({
      filePath: path,
      encoding: "base64",
      success(res) {
        resolve(res.data);
      },
      fail() {
        reject(new Error("图片不正确"));
      },
    });
  });
}

function downloadImage(noteId, imageId) {
  const current = getApp();
  return new Promise((resolve, reject) => {
    wx.downloadFile({
      url: `${current.globalData.apiBase}/api/notes/${noteId}/images/${imageId}`,
      header: {
        Authorization: `Bearer ${current.globalData.token}`,
        "X-Client": "miniprogram",
      },
      success(res) {
        if (res.statusCode === 200) {
          resolve(res.tempFilePath);
          return;
        }
        reject(new Error("图片加载失败"));
      },
      fail() {
        reject(new Error("图片加载失败"));
      },
    });
  });
}

Page({
  data: {
    id: "",
    title: "",
    body: "",
    images: [],
    error: "",
    needPrivacy: false,
  },
  onLoad(query) {
    this.setData({ id: query.id || "" });
  },
  onShow() {
    if (!requireLogin()) {
      return;
    }
    wx.getPrivacySetting({
      success: (res) => this.setData({ needPrivacy: Boolean(res.needAuthorization) }),
    });
    if (this.data.id) {
      this.load();
    }
  },
  agreePrivacy() {
    this.setData({ needPrivacy: false });
  },
  onTitle(event) {
    this.setData({ title: event.detail.value });
  },
  onBody(event) {
    this.setData({ body: event.detail.value });
  },
  async load() {
    try {
      const payload = await request("/api/notes");
      const note = (payload.notes || []).find((item) => item.id === this.data.id);
      if (!note) {
        this.setData({ error: "找不到这条随记" });
        return;
      }
      const images = [];
      for (const image of note.images || []) {
        const preview = await downloadImage(note.id, image.id);
        images.push({ key: image.id, id: image.id, preview });
      }
      this.setData({ title: note.title, body: note.body, images, error: "" });
    } catch (error) {
      this.setData({ error: error.message || "加载失败" });
    }
  },
  pick() {
    if (this.data.images.length >= 6) {
      this.setData({ error: "最多 6 张图片" });
      return;
    }
    wx.chooseMedia({
      count: 6 - this.data.images.length,
      mediaType: ["image"],
      success: async (res) => {
        const next = this.data.images.slice();
        for (const file of res.tempFiles) {
          const compressed = await new Promise((resolve) => {
            wx.compressImage({
              src: file.tempFilePath,
              quality: 70,
              success: (out) => resolve(out.tempFilePath),
              fail: () => resolve(file.tempFilePath),
            });
          });
          const data = await readBase64(compressed);
          next.push({
            key: `${Date.now()}-${next.length}`,
            preview: compressed,
            dataUrl: `data:${mimeOf(compressed)};base64,${data}`,
          });
        }
        this.setData({ images: next, error: "" });
      },
    });
  },
  removeImage(event) {
    const key = event.currentTarget.dataset.key;
    this.setData({ images: this.data.images.filter((item) => item.key !== key) });
  },
  async save() {
    const images = this.data.images.map((item) => (item.id ? { id: item.id } : { dataUrl: item.dataUrl }));
    try {
      if (this.data.id) {
        await request(`/api/notes/${this.data.id}`, {
          method: "PATCH",
          data: { title: this.data.title, body: this.data.body, images },
        });
      } else {
        await request("/api/notes", {
          method: "POST",
          data: { title: this.data.title, body: this.data.body, images },
        });
      }
      wx.navigateBack();
    } catch (error) {
      this.setData({ error: error.message || "没有保存" });
    }
  },
  async remove() {
    try {
      await request(`/api/notes/${this.data.id}`, { method: "DELETE" });
      wx.navigateBack();
    } catch (error) {
      this.setData({ error: error.message || "没有删掉" });
    }
  },
});
