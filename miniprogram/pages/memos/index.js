const { request, requireLogin } = require("../../utils/api");

Page({
  data: { title: "", body: "", editingId: "", memos: [], error: "" },
  onShow() {
    if (!requireLogin()) {
      return;
    }
    this.load();
  },
  onTitle(event) {
    this.setData({ title: event.detail.value });
  },
  onBody(event) {
    this.setData({ body: event.detail.value });
  },
  async load() {
    try {
      const payload = await request("/api/memos");
      this.setData({ memos: payload.memos || [], error: "" });
    } catch (error) {
      this.setData({ error: error.message || "加载失败" });
    }
  },
  edit(event) {
    const memo = this.data.memos.find((item) => item.id === event.currentTarget.dataset.id);
    if (!memo) {
      return;
    }
    this.setData({ editingId: memo.id, title: memo.title, body: memo.body });
  },
  async save() {
    try {
      if (this.data.editingId) {
        await request(`/api/memos/${this.data.editingId}`, {
          method: "PATCH",
          data: { title: this.data.title, body: this.data.body },
        });
      } else {
        await request("/api/memos", {
          method: "POST",
          data: { title: this.data.title, body: this.data.body },
        });
      }
      this.setData({ title: "", body: "", editingId: "" });
      this.load();
    } catch (error) {
      this.setData({ error: error.message || "没有保存" });
    }
  },
  async remove(event) {
    try {
      await request(`/api/memos/${event.currentTarget.dataset.id}`, { method: "DELETE" });
      this.load();
    } catch (error) {
      this.setData({ error: error.message || "没有删掉" });
    }
  },
});
