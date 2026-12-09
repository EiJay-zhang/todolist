const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(value: FormDataEntryValue | null): string {
  if (typeof value !== "string") {
    return "";
  }
  return value.trim().toLowerCase();
}

export function readPassword(value: FormDataEntryValue | null): string {
  if (typeof value !== "string") {
    return "";
  }
  return value;
}

export function validateCredentials(
  email: string,
  password: string,
): string | null {
  if (!EMAIL_PATTERN.test(email)) {
    return "请输入有效邮箱";
  }
  if (password.length < 8) {
    return "密码至少 8 位";
  }
  if (password.length > 128) {
    return "密码不能超过 128 位";
  }
  return null;
}

export function readTitle(value: FormDataEntryValue | null): string {
  if (typeof value !== "string") {
    return "";
  }
  return value.trim().slice(0, 200);
}

export function parseDateInput(
  value: unknown,
  required: boolean,
): { ok: true; date: Date | null } | { ok: false; error: string } {
  if (value == null || value === "") {
    if (required) {
      return { ok: false, error: "请选择日期" };
    }
    return { ok: true, date: null };
  }
  if (typeof value !== "string") {
    return { ok: false, error: "请选择有效日期" };
  }
  const date = readDueDate(value);
  if (!date) {
    return { ok: false, error: "请选择有效日期" };
  }
  return { ok: true, date };
}

export function readDueDate(value: FormDataEntryValue | null): Date | null {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }

  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  return date;
}
