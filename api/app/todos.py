import secrets
from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.models import Todo


def new_id() -> str:
    return secrets.token_hex(16)


def utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def present_todo(row: Todo) -> dict[str, object]:
    return {
        "id": row.id,
        "title": row.title,
        "done": row.done,
        "dueDate": row.dueDate.isoformat() if row.dueDate else None,
    }


def list_todos(db: Session, user_id: str) -> list[dict[str, object]]:
    rows = db.scalars(
        select(Todo).where(Todo.userId == user_id).order_by(Todo.done.asc(), Todo.createdAt.desc())
    ).all()
    return [present_todo(row) for row in rows]


def create_todo(db: Session, user_id: str, title: str, due_date) -> dict[str, object]:
    now = utcnow()
    row = Todo(
        id=new_id(),
        title=title,
        done=False,
        dueDate=due_date,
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
    row.updatedAt = utcnow()
    db.commit()
    return present_todo(row)


def delete_todo(db: Session, user_id: str, todo_id: str) -> bool:
    result = db.execute(delete(Todo).where(Todo.id == todo_id, Todo.userId == user_id))
    db.commit()
    return result.rowcount > 0
