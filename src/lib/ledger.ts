export type LedgerKind = "expense" | "income";

export type LedgerEntry = {
  id: string;
  kind: LedgerKind;
  amount: number;
  date: string;
  category: string;
  note: string;
  createdAt: string;
};

export const expenseCategories = ["餐饮", "交通", "购物", "居住", "日用", "娱乐", "医疗", "其他"] as const;
export const incomeCategories = ["工资", "奖金", "红包", "理财", "其他"] as const;

export function categoriesFor(kind: LedgerKind): readonly string[] {
  return kind === "income" ? incomeCategories : expenseCategories;
}

export function formatYuan(cents: number) {
  const abs = Math.abs(cents);
  return `${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}

export function kindLabel(kind: LedgerKind) {
  return kind === "income" ? "收入" : "支出";
}

export function parseYuan(value: string) {
  const text = value.trim().replace(/[,，¥￥元]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(text)) {
    return null;
  }
  const [yuan, frac = ""] = text.split(".");
  const cents = Number(yuan) * 100 + Number(frac.padEnd(2, "0"));
  if (!Number.isSafeInteger(cents) || cents <= 0 || cents > 999999999) {
    return null;
  }
  return cents;
}
