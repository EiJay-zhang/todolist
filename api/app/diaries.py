from datetime import datetime
from typing import Optional

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.models import Diary
from app.todos import new_id, utcnow
from app.validators import read_body

MOODS = frozenset({"glad", "calm", "okay", "tired", "down", "annoyed"})


def read_mood(value: object) -> str:
    if not isinstance(value, str) or value not in MOODS:
        raise ValueError("请选择心情")
    return value


def read_diary(value: object) -> str:
    return read_body(value)


def _timestamp(value: datetime) -> str:
    return value.isoformat(timespec="seconds") + "Z"


def present_diary(row: Diary) -> dict[str, object]:
    return {
        "id": row.id,
        "mood": row.mood,
        "date": row.day.isoformat(),
        "body": row.body,
        "createdAt": _timestamp(row.createdAt),
    }


def list_diaries(db: Session, user_id: str) -> list[dict[str, object]]:
    rows = db.scalars(
        select(Diary).where(Diary.userId == user_id).order_by(Diary.day.desc(), Diary.createdAt.desc())
    ).all()
    return [present_diary(row) for row in rows]


def create_diary(db: Session, user_id: str, mood: str, day, body: str) -> dict[str, object]:
    now = utcnow()
    row = Diary(
        id=new_id(),
        mood=mood,
        day=day,
        body=body,
        createdAt=now,
        updatedAt=now,
        userId=user_id,
    )
    db.add(row)
    db.commit()
    return present_diary(row)


def update_diary(db: Session, user_id: str, diary_id: str, mood: str, day, body: str) -> Optional[dict]:
    row = db.scalar(select(Diary).where(Diary.id == diary_id, Diary.userId == user_id))
    if row is None:
        return None
    row.mood = mood
    row.day = day
    row.body = body
    row.updatedAt = utcnow()
    db.commit()
    return present_diary(row)


def delete_diary(db: Session, user_id: str, diary_id: str) -> bool:
    result = db.execute(delete(Diary).where(Diary.id == diary_id, Diary.userId == user_id))
    db.commit()
    return result.rowcount > 0
