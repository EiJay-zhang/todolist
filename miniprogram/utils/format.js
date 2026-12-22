function pad(value) {
  return String(value).padStart(2, "0");
}

function todayIso(now) {
  const date = now || new Date();
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function monthIso(now) {
  return todayIso(now).slice(0, 7);
}

function formatYuan(cents) {
  const abs = Math.abs(cents || 0);
  return `${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}

function parseYuan(value) {
  const text = String(value || "")
    .trim()
    .replace(/[,，¥￥元]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(text)) {
    return null;
  }
  const parts = text.split(".");
  const cents = Number(parts[0]) * 100 + Number((parts[1] || "").padEnd(2, "0"));
  if (!Number.isSafeInteger(cents) || cents <= 0) {
    return null;
  }
  return cents;
}

function monthCells(year, month) {
  const first = new Date(year, month - 1, 1);
  const start = first.getDay();
  const days = new Date(year, month, 0).getDate();
  const cells = [];
  for (let i = 0; i < start; i += 1) {
    cells.push({ key: `e${i}`, day: "", iso: "" });
  }
  for (let day = 1; day <= days; day += 1) {
    const iso = `${year}-${pad(month)}-${pad(day)}`;
    cells.push({ key: iso, day, iso });
  }
  return cells;
}

module.exports = {
  todayIso,
  monthIso,
  formatYuan,
  parseYuan,
  monthCells,
};
