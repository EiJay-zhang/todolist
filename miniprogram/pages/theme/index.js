const { request, requireLogin } = require("../../utils/api");

const presets = {
  paper: {
    id: "paper",
    color: "#c4a574",
    vars: {
      "--zinc-50": "#f7f3ec",
      "--zinc-100": "#efe6d6",
      "--zinc-200": "#e3d5c0",
      "--zinc-300": "#cdbba3",
      "--zinc-400": "#a89278",
      "--zinc-500": "#8a7360",
      "--zinc-600": "#6d5948",
      "--zinc-700": "#574536",
      "--zinc-800": "#3c2e24",
      "--zinc-900": "#2a211b",
      "--zinc-950": "#1c1612",
      "--page": "#f3ecdf",
      "--glow": "rgba(214, 164, 104, 0.38)",
      "--glow-2": "rgba(116, 146, 124, 0.24)",
      "--page-dark": "#14110e",
      "--glow-dark": "rgba(132, 82, 40, 0.32)",
      "--glow-2-dark": "rgba(64, 96, 82, 0.24)",
      "--selection": "#e7d3b0",
      "--selection-ink": "#1c1612",
      "--foreground": "#1c1612",
    },
  },
  leaf: {
    id: "leaf",
    color: "#6d8f72",
    vars: {
      "--zinc-50": "#f3f6f1",
      "--zinc-100": "#e4ece3",
      "--zinc-200": "#cfdccb",
      "--zinc-300": "#b3c6ae",
      "--zinc-400": "#8aa484",
      "--zinc-500": "#6d8668",
      "--zinc-600": "#556b51",
      "--zinc-700": "#42543f",
      "--zinc-800": "#2f3d2d",
      "--zinc-900": "#222c21",
      "--zinc-950": "#161c15",
      "--page": "#eef3eb",
      "--glow": "rgba(109, 143, 114, 0.32)",
      "--glow-2": "rgba(164, 140, 92, 0.2)",
      "--page-dark": "#10140f",
      "--glow-dark": "rgba(70, 104, 76, 0.3)",
      "--glow-2-dark": "rgba(92, 80, 48, 0.22)",
      "--selection": "#c9d8c4",
      "--selection-ink": "#161c15",
      "--foreground": "#161c15",
    },
  },
  ink: {
    id: "ink",
    color: "#4d5d73",
    vars: {
      "--zinc-50": "#f4f6f8",
      "--zinc-100": "#e6eaef",
      "--zinc-200": "#d3dae3",
      "--zinc-300": "#b7c2d0",
      "--zinc-400": "#8d9aab",
      "--zinc-500": "#6d7b8d",
      "--zinc-600": "#556274",
      "--zinc-700": "#414c5b",
      "--zinc-800": "#2d3540",
      "--zinc-900": "#21272f",
      "--zinc-950": "#161a20",
      "--page": "#eef1f4",
      "--glow": "rgba(77, 93, 115, 0.28)",
      "--glow-2": "rgba(120, 132, 148, 0.2)",
      "--page-dark": "#101318",
      "--glow-dark": "rgba(70, 84, 104, 0.3)",
      "--glow-2-dark": "rgba(60, 68, 80, 0.22)",
      "--selection": "#c9d2de",
      "--selection-ink": "#161a20",
      "--foreground": "#161a20",
    },
  },
};

Page({
  data: { themeId: "paper", error: "", message: "" },
  onShow() {
    if (!requireLogin()) {
      return;
    }
    this.load();
  },
  async load() {
    try {
      const prefs = await request("/api/prefs");
      this.setData({ themeId: (prefs.theme && prefs.theme.id) || "paper", error: "" });
    } catch (error) {
      this.setData({ error: error.message || "加载失败" });
    }
  },
  async pick(event) {
    const theme = presets[event.currentTarget.dataset.id];
    try {
      await request("/api/prefs", { method: "PATCH", data: { theme } });
      this.setData({ themeId: theme.id, message: "已保存到账号", error: "" });
    } catch (error) {
      this.setData({ error: error.message || "没有保存" });
    }
  },
});
