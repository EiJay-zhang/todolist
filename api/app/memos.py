from datetime import datetime
from typing import Optional

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.models import Memo
from app.todos import new_id, utcnow


def _timestamp(value: datetime) -> str:
    return value.isoformat(timespec="seconds") + "Z"


def present_memo(row: Memo) -> dict[str, object]:
    return {
        "id": row.id,
        "title": row.title,
        "body": row.body,
        "updatedAt": _timestamp(row.updatedAt),
    }


def list_memos(db: Session, user_id: str) -> list[dict[str, object]]:
    rows = db.scalars(
        select(Memo).where(Memo.userId == user_id).order_by(Memo.updatedAt.desc(), Memo.createdAt.desc())
    ).all()
    return [present_memo(row) for row in rows]


def create_memo(db: Session, user_id: str, title: str, body: str) -> dict[str, object]:
    now = utcnow()
    row = Memo(
        id=new_id(),
        title=title,
        body=body,
        createdAt=now,
        updatedAt=now,
        userId=user_id,
    )
    db.add(row)
    db.commit()
    return present_memo(row)


def update_memo(db: Session, user_id: str, memo_id: str, fields: dict) -> Optional[dict]:
    row = db.scalar(select(Memo).where(Memo.id == memo_id, Memo.userId == user_id))
    if row is None:
        return None
    if "title" in fields:
        row.title = str(fields["title"])
    if "body" in fields:
        row.body = str(fields["body"])
    row.updatedAt = utcnow()
    db.commit()
    return present_memo(row)


def delete_memo(db: Session, user_id: str, memo_id: str) -> bool:
    result = db.execute(delete(Memo).where(Memo.id == memo_id, Memo.userId == user_id))
    db.commit()
    return result.rowcount > 0
