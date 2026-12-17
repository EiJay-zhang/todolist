import secrets
from datetime import date, datetime, timezone
from typing import Optional

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.dates import next_occurrence, today_iso
from app.models import Todo

URGENCY_RANK = {"urgent": 0, "high": 1, "normal": 2}
REPEATS = frozenset({"none", "daily", "weekly", "monthly"})


def read_repeat(value: object, *, default: bool) -> str:
    if value is None or value == "":
        if default:
            return "none"
        raise ValueError("重复方式不正确")
    if not isinstance(value, str) or value not in REPEATS:
        raise ValueError("重复方式不正确")
    return value


def read_urgency(value: object, *, default: bool) -> str:
    if value is None or value == "":
        if default:
            return "normal"
        raise ValueError("紧急程度不正确")
    if not isinstance(value, str) or value not in URGENCY_RANK:
        raise ValueError("紧急程度不正确")
    return value


def new_id() -> str:
    return secrets.token_hex(16)


def utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def _clock(value: object) -> Optional[str]:
    if value is None:
        return None
    if isinstance(value, str):
        return value[:5]
    return value.strftime("%H:%M")


def _minutes(value: object) -> int:
    clock = _clock(value)
    if clock is None:
        return 24 * 60
    hour, minute = (int(part) for part in clock.split(":"))
    return hour * 60 + minute


def present_todo(row: Todo) -> dict[str, object]:
    return {
        "id": row.id,
        "title": row.title,
        "done": row.done,
        "dueDate": row.dueDate.isoformat() if row.dueDate else None,
        "dueTime": _clock(row.dueTime),
        "urgency": row.urgency,
        "repeat": row.repeat,
    }


def list_todos(db: Session, user_id: str) -> list[dict[str, object]]:
    rows = list(db.scalars(select(Todo).where(Todo.userId == user_id)).all())

    def sort_key(row: Todo) -> tuple:
        if row.dueDate is None:
            when = (1, 0, 0)
        else:
            when = (0, row.dueDate.toordinal(), _minutes(row.dueTime))
        return (row.done, URGENCY_RANK.get(row.urgency, 2), *when, -row.createdAt.timestamp())

    rows.sort(key=sort_key)
    return [present_todo(row) for row in rows]


def create_todo(
    db: Session,
    user_id: str,
    title: str,
    due_date,
    due_time,
    urgency: str,
    repeat: str = "none",
) -> dict[str, object]:
    now = utcnow()
    row = Todo(
        id=new_id(),
        title=title,
        done=False,
        dueDate=due_date,
        dueTime=due_time,
        urgency=urgency,
        repeat=repeat,
        createdAt=now,
        updatedAt=now,
        userId=user_id,
    )
    db.add(row)
    db.commit()
    return present_todo(row)


def _spawn_next(db: Session, row: Todo, now: datetime) -> None:
    if row.repeat not in {"daily", "weekly", "monthly"} or row.dueDate is None:
        return
    today = date.fromisoformat(today_iso())
    due = next_occurrence(row.dueDate, row.repeat, today)
    db.add(
        Todo(
            id=new_id(),
            title=row.title,
            done=False,
            dueDate=due,
            dueTime=row.dueTime,
            urgency=row.urgency,
            repeat=row.repeat,
            createdAt=now,
            updatedAt=now,
            userId=row.userId,
        )
    )


def update_todo(db: Session, user_id: str, todo_id: str, fields: dict) -> Optional[dict]:
    row = db.scalar(select(Todo).where(Todo.id == todo_id, Todo.userId == user_id))
    if row is None:
        return None
    was_done = row.done
    if "title" in fields:
        row.title = str(fields["title"])
    if "done" in fields:
        row.done = bool(fields["done"])
    if "urgency" in fields:
        row.urgency = str(fields["urgency"])
    if "repeat" in fields:
        row.repeat = str(fields["repeat"])
    if "dueDate" in fields:
        row.dueDate = fields["dueDate"]
    if "dueTime" in fields:
        row.dueTime = fields["dueTime"]
    if row.dueDate is None:
        if row.dueTime is not None and "dueDate" not in fields:
            raise ValueError("请先选择日期")
        row.dueTime = None
    now = utcnow()
    if not was_done and row.done:
        _spawn_next(db, row, now)
    row.updatedAt = now
    db.commit()
    return present_todo(row)


def delete_todo(db: Session, user_id: str, todo_id: str) -> bool:
    result = db.execute(delete(Todo).where(Todo.id == todo_id, Todo.userId == user_id))
    db.commit()
    return result.rowcount > 0


def delete_completed(db: Session, user_id: str) -> int:
    result = db.execute(delete(Todo).where(Todo.userId == user_id, Todo.done.is_(True)))
    db.commit()
    return int(result.rowcount or 0)
