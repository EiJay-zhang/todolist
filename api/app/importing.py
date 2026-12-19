import re
from typing import Optional

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.cipher import seal
from app.diaries import read_diary, read_mood
from app.guides import _dump_stops, read_stops
from app.ledger import read_category, read_cents, read_kind, read_note
from app.models import (
    Anniversary,
    Countdown,
    Diary,
    Guide,
    LedgerBudget,
    LedgerEntry,
    Memo,
    Note,
    NoteImage,
    Span,
    Todo,
    VaultEntry,
)
from app.notes import parse_images
from app.todos import new_id, read_repeat, read_urgency, utcnow
from app.validators import parse_date, parse_time, read_body, read_place, read_title
from app.vault import read_account, read_name, read_secret, read_vault_note

_ID = re.compile(r"^[A-Za-z0-9]{1,64}$")
_LIMIT = 5000
_KINDS = frozenset({"guide", "plan"})


def _owned_id(db: Session, model, user_id: str, raw: object) -> tuple[Optional[str], bool]:
    if not isinstance(raw, str) or _ID.fullmatch(raw) is None:
        return new_id(), False
    row = db.get(model, raw)
    if row is None:
        return raw, False
    if getattr(row, "userId", None) == user_id:
        return raw, True
    return new_id(), False


def _items(payload: dict, key: str) -> list:
    value = payload.get(key, [])
    if value is None:
        return []
    if not isinstance(value, list):
        raise ValueError("文件格式不正确")
    return value


def import_account(db: Session, user_id: str, payload: object) -> dict[str, int]:
    if not isinstance(payload, dict):
        raise ValueError("文件格式不正确")
    groups = (
        "todos",
        "memos",
        "notes",
        "diaries",
        "guides",
        "anniversaries",
        "countdowns",
        "spans",
        "ledger",
        "budgets",
        "vault",
    )
    rows = [item for key in groups for item in _items(payload, key)]
    if len(rows) > _LIMIT:
        raise ValueError("一次最多导入 5000 条")
    imported = 0
    skipped = 0
    now = utcnow()
    for key in groups:
        for item in _items(payload, key):
            if not isinstance(item, dict):
                skipped += 1
                continue
            try:
                added = _insert(db, user_id, key, item, now)
            except ValueError:
                skipped += 1
                continue
            if added:
                imported += 1
            else:
                skipped += 1
    db.commit()
    return {"imported": imported, "skipped": skipped}


def _insert(db: Session, user_id: str, key: str, item: dict, now) -> bool:
    if key == "todos":
        return _todo(db, user_id, item, now)
    if key == "memos":
        return _memo(db, user_id, item, now)
    if key == "notes":
        return _note(db, user_id, item, now)
    if key == "diaries":
        return _diary(db, user_id, item, now)
    if key == "guides":
        return _guide(db, user_id, item, now)
    if key == "anniversaries":
        return _anniversary(db, user_id, item, now)
    if key == "countdowns":
        return _countdown(db, user_id, item, now)
    if key == "spans":
        return _span(db, user_id, item, now)
    if key == "ledger":
        return _ledger(db, user_id, item, now)
    if key == "budgets":
        return _budget(db, user_id, item, now)
    if key == "vault":
        return _vault(db, user_id, item, now)
    return False


def _todo(db: Session, user_id: str, item: dict, now) -> bool:
    title = read_title(item.get("title"))
    if not title:
        raise ValueError("请填写待办")
    due = parse_date(item.get("dueDate"), required=False)
    clock = parse_time(item.get("dueTime"), required=False)
    if clock is not None and due is None:
        raise ValueError("请先选择日期")
    repeat = read_repeat(item.get("repeat"), default=True)
    row_id, exists = _owned_id(db, Todo, user_id, item.get("id"))
    if exists or row_id is None:
        return False
    db.add(
        Todo(
            id=row_id,
            title=title,
            done=item.get("done") is True,
            dueDate=due,
            dueTime=clock,
            urgency=read_urgency(item.get("urgency"), default=True),
            repeat=repeat,
            seriesId=row_id if repeat != "none" else None,
            createdAt=now,
            updatedAt=now,
            userId=user_id,
        )
    )
    return True


def _memo(db: Session, user_id: str, item: dict, now) -> bool:
    title = read_title(item.get("title"))
    if not title:
        raise ValueError("请填写标题")
    row_id, exists = _owned_id(db, Memo, user_id, item.get("id"))
    if exists or row_id is None:
        return False
    db.add(
        Memo(
            id=row_id,
            title=title,
            body=read_body(item.get("body")),
            createdAt=now,
            updatedAt=now,
            userId=user_id,
        )
    )
    return True


def _note(db: Session, user_id: str, item: dict, now) -> bool:
    body = read_body(item.get("body"))
    images = parse_images(item.get("images"), allow_ids=False)
    if not body and not images:
        raise ValueError("请填写内容")
    row_id, exists = _owned_id(db, Note, user_id, item.get("id"))
    if exists or row_id is None:
        return False
    db.add(
        Note(
            id=row_id,
            title=read_title(item.get("title")),
            body=body,
            createdAt=now,
            updatedAt=now,
            userId=user_id,
        )
    )
    for position, image in enumerate(images):
        db.add(
            NoteImage(
                id=new_id(),
                noteId=row_id,
                mime=str(image["mime"]),
                data=bytes(image["data"]),
                position=position,
                createdAt=now,
            )
        )
    return True


def _diary(db: Session, user_id: str, item: dict, now) -> bool:
    day = parse_date(item.get("date"), required=True)
    row_id, exists = _owned_id(db, Diary, user_id, item.get("id"))
    if exists or row_id is None or day is None:
        return False
    db.add(
        Diary(
            id=row_id,
            mood=read_mood(item.get("mood")),
            day=day,
            body=read_diary(item.get("body")),
            createdAt=now,
            updatedAt=now,
            userId=user_id,
        )
    )
    return True


def _guide(db: Session, user_id: str, item: dict, now) -> bool:
    title = read_title(item.get("title"))
    kind = item.get("kind")
    if not title or kind not in _KINDS:
        raise ValueError("攻略不正确")
    start = parse_date(item.get("startDate"), required=False)
    end = parse_date(item.get("endDate"), required=False)
    if end is not None and start is None:
        raise ValueError("请先选择开始日期")
    if start is not None and end is not None and end < start:
        raise ValueError("结束日期不能早于开始日期")
    row_id, exists = _owned_id(db, Guide, user_id, item.get("id"))
    if exists or row_id is None:
        return False
    db.add(
        Guide(
            id=row_id,
            kind=str(kind),
            title=title,
            place=read_place(item.get("place")),
            startDate=start,
            endDate=end,
            body=read_body(item.get("body")),
            stops=_dump_stops(read_stops(item.get("stops"))),
            createdAt=now,
            updatedAt=now,
            userId=user_id,
        )
    )
    return True


def _anniversary(db: Session, user_id: str, item: dict, now) -> bool:
    title = read_title(item.get("title"))
    day = parse_date(item.get("date"), required=True)
    if not title or day is None:
        raise ValueError("纪念日不正确")
    row_id, exists = _owned_id(db, Anniversary, user_id, item.get("id"))
    if exists or row_id is None:
        return False
    db.add(Anniversary(id=row_id, title=title, day=day, createdAt=now, updatedAt=now, userId=user_id))
    return True


def _countdown(db: Session, user_id: str, item: dict, now) -> bool:
    title = read_title(item.get("title"))
    day = parse_date(item.get("date"), required=True)
    if not title or day is None:
        raise ValueError("倒计时不正确")
    row_id, exists = _owned_id(db, Countdown, user_id, item.get("id"))
    if exists or row_id is None:
        return False
    db.add(Countdown(id=row_id, title=title, day=day, createdAt=now, updatedAt=now, userId=user_id))
    return True


def _span(db: Session, user_id: str, item: dict, now) -> bool:
    title = read_title(item.get("title"))
    start = parse_date(item.get("startDate"), required=True)
    end = parse_date(item.get("endDate"), required=True)
    if not title or start is None or end is None or end < start:
        raise ValueError("跨度不正确")
    row_id, exists = _owned_id(db, Span, user_id, item.get("id"))
    if exists or row_id is None:
        return False
    db.add(Span(id=row_id, title=title, startDay=start, endDay=end, createdAt=now, updatedAt=now, userId=user_id))
    return True


def _ledger(db: Session, user_id: str, item: dict, now) -> bool:
    day = parse_date(item.get("date"), required=True)
    if day is None:
        raise ValueError("日期不正确")
    row_id, exists = _owned_id(db, LedgerEntry, user_id, item.get("id"))
    if exists or row_id is None:
        return False
    db.add(
        LedgerEntry(
            id=row_id,
            kind=read_kind(item.get("kind")),
            amount=read_cents(item.get("amount")),
            day=day,
            category=read_category(item.get("category")),
            note=read_note(item.get("note")),
            createdAt=now,
            updatedAt=now,
            userId=user_id,
        )
    )
    return True


def _budget(db: Session, user_id: str, item: dict, now) -> bool:
    category = read_category(item.get("category"))
    amount = read_cents(item.get("amount"))
    row = db.scalar(select(LedgerBudget).where(LedgerBudget.userId == user_id, LedgerBudget.category == category))
    if row is not None:
        if row.amount == amount:
            return False
        row.amount = amount
        row.updatedAt = now
        return True
    row_id, exists = _owned_id(db, LedgerBudget, user_id, item.get("id"))
    if exists or row_id is None:
        return False
    db.add(
        LedgerBudget(
            id=row_id,
            category=category,
            amount=amount,
            createdAt=now,
            updatedAt=now,
            userId=user_id,
        )
    )
    return True


def _vault(db: Session, user_id: str, item: dict, now) -> bool:
    secret = read_secret(item.get("password"), required=True)
    if secret is None:
        raise ValueError("请填写密码")
    row_id, exists = _owned_id(db, VaultEntry, user_id, item.get("id"))
    if exists or row_id is None:
        return False
    db.add(
        VaultEntry(
            id=row_id,
            name=read_name(item.get("name")),
            account=read_account(item.get("account")),
            secret=seal(secret),
            note=read_vault_note(item.get("note")),
            createdAt=now,
            updatedAt=now,
            userId=user_id,
        )
    )
    return True
