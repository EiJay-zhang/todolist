const { request, requireLogin } = require("../../utils/api");

function clock(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const minutes = String(Math.floor(total / 60)).padStart(2, "0");
  const seconds = String(total % 60).padStart(2, "0");
  return `${minutes}:${seconds}`;
}

Page({
  data: {
    minutes: "5",
    seconds: "0",
    remainMs: 5 * 60 * 1000,
    remainText: "05:00",
    elapsedMs: 0,
    elapsedText: "00:00",
    countdownRunning: false,
    watchRunning: false,
    error: "",
  },
  onShow() {
    if (!requireLogin()) {
      return;
    }
    this.load();
  },
  onHide() {
    this.stopTick();
    this.save();
  },
  onUnload() {
    this.stopTick();
    this.save();
  },
  onMinutes(event) {
    this.setData({ minutes: event.detail.value });
  },
  onSeconds(event) {
    this.setData({ seconds: event.detail.value });
  },
  tick() {
    this.stopTick();
    this.timer = setInterval(() => {
      const next = {};
      if (this.data.countdownRunning) {
        const remainMs = Math.max(0, this.data.remainMs - 250);
        next.remainMs = remainMs;
        next.remainText = clock(remainMs);
        if (remainMs === 0) {
          next.countdownRunning = false;
          wx.vibrateShort();
        }
      }
      if (this.data.watchRunning) {
        const elapsedMs = this.data.elapsedMs + 250;
        next.elapsedMs = elapsedMs;
        next.elapsedText = clock(elapsedMs);
      }
      if (Object.keys(next).length) {
        this.setData(next);
      }
    }, 250);
  },
  stopTick() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  },
  startCountdown() {
    if (!this.data.countdownRunning && this.data.remainMs <= 0) {
      const remainMs =
        Math.min(59, Number(this.data.minutes) || 0) * 60 * 1000 + Math.min(59, Number(this.data.seconds) || 0) * 1000;
      this.setData({ remainMs, remainText: clock(remainMs) });
    }
    this.setData({ countdownRunning: true });
    this.tick();
  },
  pauseCountdown() {
    this.setData({ countdownRunning: false });
    this.save();
  },
  resetCountdown() {
    const remainMs =
      Math.min(59, Number(this.data.minutes) || 0) * 60 * 1000 + Math.min(59, Number(this.data.seconds) || 0) * 1000;
    this.setData({ countdownRunning: false, remainMs, remainText: clock(remainMs) });
    this.save();
  },
  startWatch() {
    this.setData({ watchRunning: true });
    this.tick();
  },
  pauseWatch() {
    this.setData({ watchRunning: false });
    this.save();
  },
  resetWatch() {
    this.setData({ watchRunning: false, elapsedMs: 0, elapsedText: "00:00" });
    this.save();
  },
  async load() {
    try {
      const prefs = await request("/api/prefs");
      const timer = prefs.timer || {};
      const countdown = timer.countdown;
      const stopwatch = timer.stopwatch;
      const next = { error: "" };
      if (countdown) {
        next.minutes = String(countdown.hours * 60 + countdown.minutes);
        next.seconds = String(countdown.seconds);
        next.remainMs = countdown.remainingMs;
        next.remainText = clock(countdown.remainingMs);
      }
      if (stopwatch) {
        next.elapsedMs = stopwatch.elapsedMs;
        next.elapsedText = clock(stopwatch.elapsedMs);
      }
      this.setData(next);
    } catch (error) {
      this.setData({ error: error.message || "加载失败" });
    }
  },
  async save() {
    try {
      await request("/api/prefs", {
        method: "PATCH",
        data: {
          timer: {
            countdown: {
              hours: 0,
              minutes: Math.min(59, Number(this.data.minutes) || 0),
              seconds: Math.min(59, Number(this.data.seconds) || 0),
              remainingMs: this.data.remainMs,
              runningSince: null,
              status: this.data.countdownRunning ? "paused" : "idle",
            },
            stopwatch: {
              elapsedMs: this.data.elapsedMs,
              runningSince: null,
              status: this.data.watchRunning ? "paused" : "idle",
              laps: [],
            },
          },
        },
      });
    } catch (error) {
      this.setData({ error: error.message || "计时没有保存" });
    }
  },
});
