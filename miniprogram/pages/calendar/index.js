const { request, requireLogin } = require("../../utils/api");
const { todayIso, monthCells } = require("../../utils/format");

Page({
  data: {
    year: new Date().getFullYear(),
    month: new Date().getMonth() + 1,
    selected: todayIso(),
    cells: [],
    dayItems: [],
    marks: {},
    todos: [],
    diaries: [],
    anniversaries: [],
    guides: [],
    error: "",
  },
  onShow() {
    if (!requireLogin()) {
      return;
    }
    this.load();
  },
  prevMonth() {
    const date = new Date(this.data.year, this.data.month - 2, 1);
    this.setData({ year: date.getFullYear(), month: date.getMonth() + 1 }, () => this.paint());
  },
  nextMonth() {
    const date = new Date(this.data.year, this.data.month, 1);
    this.setData({ year: date.getFullYear(), month: date.getMonth() + 1 }, () => this.paint());
  },
  selectDay(event) {
    const iso = event.currentTarget.dataset.iso;
    if (!iso) {
      return;
    }
    this.setData({ selected: iso }, () => this.paint());
  },
  paint() {
    const marks = {};
    this.data.todos.forEach((todo) => {
      if (todo.dueDate) {
        marks[todo.dueDate] = true;
      }
    });
    this.data.diaries.forEach((diary) => {
      marks[diary.date] = true;
    });
    this.data.anniversaries.forEach((item) => {
      const md = (item.date || "").slice(5);
      const iso = `${this.data.year}-${md}`;
      marks[iso] = true;
    });
    this.data.guides.forEach((guide) => {
      if (guide.startDate) {
        marks[guide.startDate] = true;
      }
    });
    const cells = monthCells(this.data.year, this.data.month).map((cell) => ({
      ...cell,
      mark: Boolean(cell.iso && marks[cell.iso]),
    }));
    const selected = this.data.selected;
    const dayItems = [];
    this.data.todos.forEach((todo) => {
      if (todo.dueDate === selected) {
        dayItems.push({ key: `t-${todo.id}`, text: `待办 ${todo.title}` });
      }
    });
    this.data.diaries.forEach((diary) => {
      if (diary.date === selected) {
        dayItems.push({ key: `d-${diary.id}`, text: `日记 ${diary.body}` });
      }
    });
    this.data.anniversaries.forEach((item) => {
      if ((item.date || "").slice(5) === selected.slice(5)) {
        dayItems.push({ key: `a-${item.id}`, text: `纪念日 ${item.title}` });
      }
    });
    this.data.guides.forEach((guide) => {
      if (guide.startDate === selected) {
        dayItems.push({ key: `g-${guide.id}`, text: `攻略 ${guide.title}` });
      }
    });
    this.setData({ cells, dayItems, marks });
  },
  async load() {
    try {
      const [todos, diaries, anniversaries, guides] = await Promise.all([
        request("/api/todos"),
        request("/api/diaries"),
        request("/api/anniversaries"),
        request("/api/guides"),
      ]);
      this.setData(
        {
          todos: todos.todos || [],
          diaries: diaries.diaries || [],
          anniversaries: anniversaries.anniversaries || [],
          guides: guides.guides || [],
          error: "",
        },
        () => this.paint(),
      );
    } catch (error) {
      this.setData({ error: error.message || "加载失败" });
    }
  },
});
