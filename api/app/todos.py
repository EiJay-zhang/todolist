import secrets
from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.models import Todo

URGENCY_RANK = {"urgent": 0, "high": 1, "normal": 2}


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


def create_todo(db: Session, user_id: str, title: str, due_date, due_time, urgency: str) -> dict[str, object]:
    now = utcnow()
    row = Todo(
        id=new_id(),
        title=title,
        done=False,
        dueDate=due_date,
        dueTime=due_time,
        urgency=urgency,
        createdAt=now,
        updatedAt=now,
        userId=user_id,
    )
    db.add(row)
    db.commit()
    return present_todo(row)


def update_todo(db: Session, user_id: str, todo_id: str, fields: dict) -> Optional[dict]:
    row = db.scalar(select(Todo).where(Todo.id == todo_id, Todo.userId == user_id))
    if row is None:
        return None
    if "title" in fields:
        row.title = str(fields["title"])
    if "done" in fields:
        row.done = bool(fields["done"])
    if "urgency" in fields:
        row.urgency = str(fields["urgency"])
    if "dueDate" in fields:
        row.dueDate = fields["dueDate"]
    if "dueTime" in fields:
        row.dueTime = fields["dueTime"]
    if row.dueDate is None:
        if row.dueTime is not None and "dueDate" not in fields:
            raise ValueError("请先选择日期")
        row.dueTime = None
    row.updatedAt = utcnow()
    db.commit()
    return present_todo(row)


def delete_todo(db: Session, user_id: str, todo_id: str) -> bool:
    result = db.execute(delete(Todo).where(Todo.id == todo_id, Todo.userId == user_id))
    db.commit()
    return result.rowcount > 0
