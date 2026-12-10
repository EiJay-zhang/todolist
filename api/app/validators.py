import re
from datetime import date
from typing import Optional

_EMAIL = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")
_DAY = re.compile(r"^\d{4}-\d{2}-\d{2}$")


def normalize_email(value: object) -> str:
    if not isinstance(value, str):
        return ""
    return value.strip().lower()


def read_password(value: object) -> str:
    if not isinstance(value, str):
        return ""
    return value


def validate_credentials(email: str, password: str) -> Optional[str]:
    if _EMAIL.fullmatch(email) is None:
        return "请输入有效邮箱"
    if len(password) < 8:
        return "密码至少 8 位"
    if len(password) > 128:
        return "密码不能超过 128 位"
    return None


def read_title(value: object) -> str:
    if not isinstance(value, str):
        return ""
    return value.strip()[:200]


def read_body(value: object) -> str:
    if value is None:
        return ""
    if not isinstance(value, str):
        raise ValueError("内容不正确")
    text = value.strip()
    if len(text) > 8000:
        raise ValueError("内容不能超过 8000 字")
    return text


def parse_date(value: object, required: bool) -> Optional[date]:
    if value is None or value == "":
        if required:
            raise ValueError("请选择日期")
        return None
    if not isinstance(value, str) or _DAY.fullmatch(value) is None:
        raise ValueError("请选择有效日期")
    year, month, day = (int(part) for part in value.split("-"))
    try:
        return date(year, month, day)
    except ValueError:
        raise ValueError("请选择有效日期") from None
