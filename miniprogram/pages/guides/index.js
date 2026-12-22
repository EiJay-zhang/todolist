const { request, requireLogin } = require("../../utils/api");

function parseStops(text) {
  return String(text || "")
    .split(/[,，]/)
    .map((name) => name.trim())
    .filter(Boolean)
    .map((name) => ({ name, time: "", via: "" }));
}

Page({
  data: {
    kind: "guide",
    title: "",
    place: "",
    startDate: "",
    endDate: "",
    body: "",
    stopsText: "",
    editingId: "",
    guides: [],
    error: "",
  },
  onShow() {
    if (!requireLogin()) {
      return;
    }
    this.load();
  },
  onKind(event) {
    this.setData({ kind: event.currentTarget.dataset.value });
  },
  onTitle(event) {
    this.setData({ title: event.detail.value });
  },
  onPlace(event) {
    this.setData({ place: event.detail.value });
  },
  onStart(event) {
    this.setData({ startDate: event.detail.value });
  },
  onEnd(event) {
    this.setData({ endDate: event.detail.value });
  },
  onBody(event) {
    this.setData({ body: event.detail.value });
  },
  onStops(event) {
    this.setData({ stopsText: event.detail.value });
  },
  async load() {
    try {
      const payload = await request("/api/guides");
      this.setData({ guides: payload.guides || [], error: "" });
    } catch (error) {
      this.setData({ error: error.message || "加载失败" });
    }
  },
  edit(event) {
    const guide = this.data.guides.find((item) => item.id === event.currentTarget.dataset.id);
    if (!guide) {
      return;
    }
    this.setData({
      editingId: guide.id,
      kind: guide.kind,
      title: guide.title,
      place: guide.place,
      startDate: guide.startDate || "",
      endDate: guide.endDate || "",
      body: guide.body,
      stopsText: (guide.stops || []).map((stop) => stop.name).join("，"),
    });
  },
  async save() {
    const data = {
      kind: this.data.kind,
      title: this.data.title,
      place: this.data.place,
      startDate: this.data.startDate || null,
      endDate: this.data.endDate || null,
      body: this.data.body,
      stops: parseStops(this.data.stopsText),
    };
    try {
      if (this.data.editingId) {
        await request(`/api/guides/${this.data.editingId}`, { method: "PATCH", data });
      } else {
        await request("/api/guides", { method: "POST", data });
      }
      this.setData({
        title: "",
        place: "",
        startDate: "",
        endDate: "",
        body: "",
        stopsText: "",
        editingId: "",
      });
      this.load();
    } catch (error) {
      this.setData({ error: error.message || "没有保存" });
    }
  },
  async remove(event) {
    try {
      await request(`/api/guides/${event.currentTarget.dataset.id}`, { method: "DELETE" });
      this.load();
    } catch (error) {
      this.setData({ error: error.message || "没有删掉" });
    }
  },
});
