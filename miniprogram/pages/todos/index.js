const { request, requireLogin } = require("../../utils/api");
const { todayIso } = require("../../utils/format");

const repeatLabel = { none: "", daily: "每天", weekly: "每周", monthly: "每月" };

function dueNotices(todos) {
  const notices = [];
  const now = Date.now();
  todos.forEach((todo) => {
    if (todo.done || !todo.dueDate || !todo.dueTime) {
      return;
    }
    const due = new Date(`${todo.dueDate}T${todo.dueTime}:00`).getTime();
    const delta = due - now;
    if (delta > 0 && delta <= 15 * 60 * 1000) {
      notices.push({ key: `todo-${todo.id}`, title: todo.title, body: `${todo.dueTime} 还有不到 15 分钟` });
    } else if (delta <= 0 && now - due <= 24 * 60 * 60 * 1000) {
      notices.push({ key: `todo-${todo.id}`, title: todo.title, body: `${todo.dueTime} 到点了` });
    }
  });
  return notices;
}

Page({
  data: {
    title: "",
    dueDate: "",
    dueTime: "",
    urgency: "normal",
    repeat: "none",
    filter: "open",
    todos: [],
    visible: [],
    notices: [],
    error: "",
  },
  onShow() {
    if (!requireLogin()) {
      return;
    }
    this.load();
  },
  onTitle(event) {
    this.setData({ title: event.detail.value });
  },
  onDate(event) {
    this.setData({ dueDate: event.detail.value });
  },
  onTime(event) {
    this.setData({ dueTime: event.detail.value });
  },
  onUrgency(event) {
    this.setData({ urgency: event.currentTarget.dataset.value });
  },
  onRepeat(event) {
    this.setData({ repeat: event.currentTarget.dataset.value });
  },
  onFilter(event) {
    this.setData({ filter: event.currentTarget.dataset.value }, () => this.applyFilter());
  },
  applyFilter() {
    const filter = this.data.filter;
    const visible = this.data.todos
      .filter((todo) => {
        if (filter === "open") {
          return !todo.done;
        }
        if (filter === "urgent") {
          return !todo.done && todo.urgency === "urgent";
        }
        return true;
      })
      .map((todo) => ({ ...todo, repeatLabel: repeatLabel[todo.repeat] || "" }));
    this.setData({ visible });
  },
  async load() {
    try {
      const today = todayIso();
      const [todoPayload, anniversaryPayload, countdownPayload] = await Promise.all([
        request("/api/todos"),
        request("/api/anniversaries"),
        request("/api/countdowns"),
      ]);
      const notices = dueNotices(todoPayload.todos);
      (anniversaryPayload.anniversaries || []).forEach((item) => {
        if ((item.label || "").indexOf("就是今天") >= 0) {
          notices.push({ key: `ann-${item.id}`, title: item.title, body: "纪念日就是今天" });
        }
      });
      (countdownPayload.countdowns || []).forEach((item) => {
        if (item.date === today) {
          notices.push({ key: `cd-${item.id}`, title: item.title, body: "倒计时就是今天" });
        }
      });
      this.setData({ todos: todoPayload.todos, notices, error: "" }, () => this.applyFilter());
    } catch (error) {
      this.setData({ error: error.message || "加载失败" });
    }
  },
  async add() {
    try {
      await request("/api/todos", {
        method: "POST",
        data: {
          title: this.data.title,
          dueDate: this.data.dueDate || null,
          dueTime: this.data.dueTime || null,
          urgency: this.data.urgency,
          repeat: this.data.repeat,
        },
      });
      this.setData({ title: "", dueDate: "", dueTime: "", urgency: "normal", repeat: "none" });
      this.load();
    } catch (error) {
      this.setData({ error: error.message || "没有加上" });
    }
  },
  async toggle(event) {
    const id = event.currentTarget.dataset.id;
    const done = !event.currentTarget.dataset.done;
    try {
      await request(`/api/todos/${id}`, { method: "PATCH", data: { done } });
      this.load();
    } catch (error) {
      this.setData({ error: error.message || "没有改成" });
    }
  },
  async remove(event) {
    try {
      await request(`/api/todos/${event.currentTarget.dataset.id}`, { method: "DELETE" });
      this.load();
    } catch (error) {
      this.setData({ error: error.message || "没有删掉" });
    }
  },
  async clearDone() {
    try {
      await request("/api/todos/completed", { method: "DELETE" });
      this.load();
    } catch (error) {
      this.setData({ error: error.message || "没有清除" });
    }
  },
  goCalendar() {
    wx.navigateTo({ url: "/pages/calendar/index" });
  },
  goTimer() {
    wx.navigateTo({ url: "/pages/timer/index" });
  },
  goSearch() {
    wx.navigateTo({ url: "/pages/search/index" });
  },
});
