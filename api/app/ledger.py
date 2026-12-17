import csv
import io
import re
from datetime import date, datetime
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
from typing import Optional

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.models import LedgerBudget, LedgerEntry
from app.todos import new_id, utcnow
from app.validators import parse_date

KINDS = frozenset({"expense", "income"})
MAX_CENTS = 9_999_999_99
MAX_IMPORT_ROWS = 2000
_MONTH = re.compile(r"^\d{4}-\d{2}$")
_EXPENSE = {"支出", "expense", "out"}
_INCOME = {"收入", "income", "in"}
_HEADER = {
    "日期": "date",
    "date": "date",
    "类型": "kind",
    "type": "kind",
    "收支": "kind",
    "金额": "amount",
    "amount": "amount",
    "分类": "category",
    "类别": "category",
    "category": "category",
    "备注": "note",
    "说明": "note",
    "note": "note",
}


def read_kind(value: object) -> str:
    if not isinstance(value, str) or value not in KINDS:
        raise ValueError("请选择收入或支出")
    return value


def read_category(value: object) -> str:
    if not isinstance(value, str):
        raise ValueError("请填写分类")
    text = value.strip()
    if not text:
        raise ValueError("请填写分类")
    if len(text) > 40:
        raise ValueError("分类不能超过 40 字")
    return text


def read_note(value: object) -> str:
    if value is None:
        return ""
    if not isinstance(value, str):
        raise ValueError("备注不正确")
    text = value.strip()
    if len(text) > 200:
        raise ValueError("备注不能超过 200 字")
    return text


def read_cents(value: object) -> int:
    if isinstance(value, bool) or not isinstance(value, int):
        raise ValueError("请填写金额")
    if value <= 0:
        raise ValueError("金额要大于 0")
    if value > MAX_CENTS:
        raise ValueError("金额太大")
    return value


def parse_amount(value: object) -> int:
    if isinstance(value, bool) or not isinstance(value, (str, int)):
        raise ValueError("请填写金额")
    text = str(value).strip().replace(",", "").replace("，", "").replace("¥", "").replace("￥", "").replace("元", "")
    if text.startswith("+"):
        text = text[1:]
    if not text:
        raise ValueError("请填写金额")
    try:
        amount = Decimal(text)
    except InvalidOperation:
        raise ValueError("请填写金额") from None
    cents = int((amount * 100).quantize(Decimal("1"), rounding=ROUND_HALF_UP))
    if cents <= 0:
        raise ValueError("金额要大于 0")
    if cents > MAX_CENTS:
        raise ValueError("金额太大")
    return cents


def parse_month(value: Optional[str]) -> Optional[tuple[date, date]]:
    if value is None or value == "":
        return None
    if _MONTH.fullmatch(value) is None:
        raise ValueError("请选择有效月份")
    year, month = (int(part) for part in value.split("-"))
    try:
        start = date(year, month, 1)
    except ValueError:
        raise ValueError("请选择有效月份") from None
    if month == 12:
        end = date(year + 1, 1, 1)
    else:
        end = date(year, month + 1, 1)
    return start, end


def format_yuan(cents: int) -> str:
    return f"{cents // 100}.{cents % 100:02d}"


def kind_label(kind: str) -> str:
    return "收入" if kind == "income" else "支出"


def _timestamp(value: datetime) -> str:
    return value.isoformat(timespec="seconds") + "Z"


def present_entry(row: LedgerEntry) -> dict[str, object]:
    return {
        "id": row.id,
        "kind": row.kind,
        "amount": row.amount,
        "date": row.day.isoformat(),
        "category": row.category,
        "note": row.note,
        "createdAt": _timestamp(row.createdAt),
    }


def list_categories(db: Session, user_id: str) -> list[str]:
    rows = db.scalars(select(LedgerEntry.category).where(LedgerEntry.userId == user_id).distinct()).all()
    return sorted({row for row in rows if row})


def list_entries(db: Session, user_id: str, month: Optional[str]) -> list[dict[str, object]]:
    bounds = parse_month(month)
    query = select(LedgerEntry).where(LedgerEntry.userId == user_id)
    if bounds is not None:
        start, end = bounds
        query = query.where(LedgerEntry.day >= start, LedgerEntry.day < end)
    rows = db.scalars(query.order_by(LedgerEntry.day.desc(), LedgerEntry.createdAt.desc())).all()
    return [present_entry(row) for row in rows]


def create_entry(db: Session, user_id: str, kind: str, amount: int, day: date, category: str, note: str) -> dict[str, object]:
    now = utcnow()
    row = LedgerEntry(
        id=new_id(),
        kind=kind,
        amount=amount,
        day=day,
        category=category,
        note=note,
        createdAt=now,
        updatedAt=now,
        userId=user_id,
    )
    db.add(row)
    db.commit()
    return present_entry(row)


def update_entry(
    db: Session,
    user_id: str,
    entry_id: str,
    kind: str,
    amount: int,
    day: date,
    category: str,
    note: str,
) -> Optional[dict]:
    row = db.scalar(select(LedgerEntry).where(LedgerEntry.id == entry_id, LedgerEntry.userId == user_id))
    if row is None:
        return None
    row.kind = kind
    row.amount = amount
    row.day = day
    row.category = category
    row.note = note
    row.updatedAt = utcnow()
    db.commit()
    return present_entry(row)


def delete_entry(db: Session, user_id: str, entry_id: str) -> bool:
    result = db.execute(delete(LedgerEntry).where(LedgerEntry.id == entry_id, LedgerEntry.userId == user_id))
    db.commit()
    return result.rowcount > 0


def export_csv(entries: list[dict[str, object]]) -> bytes:
    buffer = io.StringIO()
    writer = csv.writer(buffer, lineterminator="\n")
    writer.writerow(["日期", "类型", "金额", "分类", "备注"])
    for entry in reversed(entries):
        writer.writerow(
            [
                entry["date"],
                kind_label(str(entry["kind"])),
                format_yuan(int(entry["amount"])),
                entry["category"],
                entry["note"],
            ]
        )
    return buffer.getvalue().encode("utf-8-sig")


def decode_table(raw: bytes) -> str:
    if raw.startswith(b"\xef\xbb\xbf"):
        return raw.decode("utf-8-sig")
    try:
        return raw.decode("utf-8")
    except UnicodeDecodeError:
        return raw.decode("gb18030")


def _kind_from_cell(value: str) -> str:
    text = value.strip().lower()
    if text in _EXPENSE or value.strip() in _EXPENSE:
        return "expense"
    if text in _INCOME or value.strip() in _INCOME:
        return "income"
    raise ValueError("类型请写收入或支出")


def import_csv(db: Session, user_id: str, raw: bytes) -> dict[str, object]:
    if not raw.strip():
        raise ValueError("文件是空的")
    text = decode_table(raw)
    sample = text.splitlines()[0] if text.splitlines() else ""
    delimiter = ";" if sample.count(";") > sample.count(",") else ","
    rows = list(csv.reader(io.StringIO(text), delimiter=delimiter))
    header_index = next((index for index, row in enumerate(rows) if any(cell.strip() for cell in row)), None)
    if header_index is None:
        raise ValueError("文件是空的")
    header = [_HEADER.get(cell.strip().lower(), "") for cell in rows[header_index]]
    needed = {"date", "kind", "amount", "category"}
    if not needed.issubset(set(header)):
        raise ValueError("表头需要包含：日期、类型、金额、分类")
    data_rows = rows[header_index + 1 :]
    if len(data_rows) > MAX_IMPORT_ROWS:
        raise ValueError("一次最多导入 2000 条")

    ready: list[tuple[str, int, date, str, str]] = []
    skipped: list[dict[str, object]] = []
    for offset, row in enumerate(data_rows, start=header_index + 2):
        if not any(cell.strip() for cell in row):
            continue
        cells = {name: (row[index].strip() if index < len(row) else "") for index, name in enumerate(header) if name}
        try:
            day = parse_date(cells.get("date", ""), required=True)
            if day is None:
                raise ValueError("请选择日期")
            kind = _kind_from_cell(cells.get("kind", ""))
            amount = parse_amount(cells.get("amount", ""))
            category = read_category(cells.get("category", ""))
            note = read_note(cells.get("note", ""))
        except ValueError as exc:
            skipped.append({"row": offset, "error": str(exc)})
            continue
        ready.append((kind, amount, day, category, note))

    created = _insert_many(db, user_id, ready) if ready else []
    return {"imported": len(created), "skipped": skipped}


def _insert_many(db: Session, user_id: str, rows: list[tuple[str, int, date, str, str]]) -> list[LedgerEntry]:
    now = utcnow()
    stored: list[LedgerEntry] = []
    for kind, amount, day, category, note in rows:
        row = LedgerEntry(
            id=new_id(),
            kind=kind,
            amount=amount,
            day=day,
            category=category,
            note=note,
            createdAt=now,
            updatedAt=now,
            userId=user_id,
        )
        stored.append(row)
    db.add_all(stored)
    db.commit()
    return stored


def present_budget(row: LedgerBudget) -> dict[str, object]:
    return {"id": row.id, "category": row.category, "amount": row.amount}


def list_budgets(db: Session, user_id: str) -> list[dict[str, object]]:
    rows = db.scalars(select(LedgerBudget).where(LedgerBudget.userId == user_id)).all()
    items = [present_budget(row) for row in rows]
    return sorted(items, key=lambda item: str(item["category"]))


def save_budget(db: Session, user_id: str, category: str, amount: int) -> dict[str, object]:
    row = db.scalar(select(LedgerBudget).where(LedgerBudget.userId == user_id, LedgerBudget.category == category))
    now = utcnow()
    if row is None:
        row = LedgerBudget(
            id=new_id(),
            category=category,
            amount=amount,
            createdAt=now,
            updatedAt=now,
            userId=user_id,
        )
        db.add(row)
    else:
        row.amount = amount
        row.updatedAt = now
    db.commit()
    return present_budget(row)


def delete_budget(db: Session, user_id: str, budget_id: str) -> bool:
    result = db.execute(delete(LedgerBudget).where(LedgerBudget.id == budget_id, LedgerBudget.userId == user_id))
    db.commit()
    return result.rowcount > 0
