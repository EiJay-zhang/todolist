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

export function readId(value: FormDataEntryValue | null): string {
  if (typeof value !== "string") {
    return "";
  }
  return value;
}
