const { request, requireLogin } = require("../../utils/api");
const { todayIso, monthIso, formatYuan, parseYuan } = require("../../utils/format");

function shiftMonth(month, delta) {
  const [year, mon] = month.split("-").map(Number);
  const date = new Date(year, mon - 1 + delta, 1);
  return monthIso(date);
}

Page({
  data: {
    month: monthIso(),
    kind: "expense",
    amount: "",
    category: "",
    date: todayIso(),
    note: "",
    budgetCategory: "",
    budgetAmount: "",
    entries: [],
    budgets: [],
    incomeText: "0.00",
    expenseText: "0.00",
    balanceText: "0.00",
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
  onAmount(event) {
    this.setData({ amount: event.detail.value });
  },
  onCategory(event) {
    this.setData({ category: event.detail.value });
  },
  onDate(event) {
    this.setData({ date: event.detail.value });
  },
  onNote(event) {
    this.setData({ note: event.detail.value });
  },
  onBudgetCategory(event) {
    this.setData({ budgetCategory: event.detail.value });
  },
  onBudgetAmount(event) {
    this.setData({ budgetAmount: event.detail.value });
  },
  prevMonth() {
    this.setData({ month: shiftMonth(this.data.month || monthIso(), -1) }, () => this.load());
  },
  nextMonth() {
    this.setData({ month: shiftMonth(this.data.month || monthIso(), 1) }, () => this.load());
  },
  showAll() {
    this.setData({ month: "" }, () => this.load());
  },
  async load() {
    try {
      const query = this.data.month ? `?month=${this.data.month}` : "";
      const [ledger, budgetPayload] = await Promise.all([
        request(`/api/ledger${query}`),
        request("/api/ledger/budgets"),
      ]);
      let income = 0;
      let expense = 0;
      const spent = {};
      const entries = (ledger.entries || []).map((item) => {
        if (item.kind === "income") {
          income += item.amount;
        } else {
          expense += item.amount;
          spent[item.category] = (spent[item.category] || 0) + item.amount;
        }
        return {
          ...item,
          kindLabel: item.kind === "income" ? "收入" : "支出",
          amountText: formatYuan(item.amount),
        };
      });
      const budgets = (budgetPayload.budgets || []).map((item) => ({
        ...item,
        remainText: formatYuan(item.amount - (spent[item.category] || 0)),
      }));
      this.setData({
        entries,
        budgets,
        incomeText: formatYuan(income),
        expenseText: formatYuan(expense),
        balanceText: formatYuan(income - expense),
        error: "",
      });
    } catch (error) {
      this.setData({ error: error.message || "加载失败" });
    }
  },
  async add() {
    const amount = parseYuan(this.data.amount);
    if (amount == null) {
      this.setData({ error: "请填写金额" });
      return;
    }
    try {
      await request("/api/ledger", {
        method: "POST",
        data: {
          kind: this.data.kind,
          amount,
          date: this.data.date,
          category: this.data.category,
          note: this.data.note,
        },
      });
      this.setData({ amount: "", note: "" });
      this.load();
    } catch (error) {
      this.setData({ error: error.message || "没有记上" });
    }
  },
  async remove(event) {
    try {
      await request(`/api/ledger/${event.currentTarget.dataset.id}`, { method: "DELETE" });
      this.load();
    } catch (error) {
      this.setData({ error: error.message || "没有删掉" });
    }
  },
  async saveBudget() {
    const amount = parseYuan(this.data.budgetAmount);
    if (amount == null) {
      this.setData({ error: "请填写预算" });
      return;
    }
    try {
      await request("/api/ledger/budgets", {
        method: "PUT",
        data: { category: this.data.budgetCategory, amount },
      });
      this.setData({ budgetCategory: "", budgetAmount: "" });
      this.load();
    } catch (error) {
      this.setData({ error: error.message || "没有保存预算" });
    }
  },
  async removeBudget(event) {
    try {
      await request(`/api/ledger/budgets/${event.currentTarget.dataset.id}`, { method: "DELETE" });
      this.load();
    } catch (error) {
      this.setData({ error: error.message || "没有删掉预算" });
    }
  },
  exportCsv() {
    const current = getApp();
    const query = this.data.month ? `?month=${this.data.month}` : "";
    wx.downloadFile({
      url: `${current.globalData.apiBase}/api/ledger/export${query}`,
      header: {
        Authorization: `Bearer ${current.globalData.token}`,
        "X-Client": "miniprogram",
      },
      success(res) {
        if (res.statusCode !== 200) {
          wx.showToast({ title: "导出失败", icon: "none" });
          return;
        }
        wx.openDocument({ filePath: res.tempFilePath, showMenu: true });
      },
      fail() {
        wx.showToast({ title: "导出失败", icon: "none" });
      },
    });
  },
  importCsv() {
    const current = getApp();
    wx.chooseMessageFile({
      count: 1,
      type: "file",
      extension: ["csv"],
      success: (picked) => {
        const file = picked.tempFiles[0];
        wx.uploadFile({
          url: `${current.globalData.apiBase}/api/ledger/import`,
          filePath: file.path,
          name: "file",
          header: {
            Authorization: `Bearer ${current.globalData.token}`,
            "X-Client": "miniprogram",
          },
          success: () => this.load(),
          fail: () => this.setData({ error: "导入失败" }),
        });
      },
    });
  },
});
