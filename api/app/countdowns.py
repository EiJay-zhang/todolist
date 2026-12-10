import locale
from typing import Optional

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.dates import countdown_label, days_between
from app.models import Countdown
from app.todos import new_id, utcnow


def _collation_key(title: str) -> str:
    try:
        return locale.strxfrm(title)
    except locale.Error:
        return title


def present_countdown(row: Countdown, today: str) -> dict[str, object]:
    date_iso = row.day.isoformat()
    remaining = days_between(today, date_iso)
    return {
        "id": row.id,
        "title": row.title,
        "date": date_iso,
        "daysUntil": remaining,
        "label": countdown_label(date_iso, today),
    }


def list_countdowns(db: Session, user_id: str, today: str) -> list[dict[str, object]]:
    rows = db.scalars(select(Countdown).where(Countdown.userId == user_id)).all()
    items = [present_countdown(row, today) for row in rows]

    def sort_key(item: dict[str, object]) -> tuple:
        remaining = int(item["daysUntil"])
        if remaining >= 0:
            return (0, remaining, _collation_key(str(item["title"])))
        return (1, -remaining, _collation_key(str(item["title"])))

    return sorted(items, key=sort_key)


def create_countdown(db: Session, user_id: str, title: str, day, today: str) -> dict[str, object]:
    now = utcnow()
    row = Countdown(
        id=new_id(),
        title=title,
        day=day,
        createdAt=now,
        updatedAt=now,
        userId=user_id,
    )
    db.add(row)
    db.commit()
    return present_countdown(row, today)


def update_countdown(
    db: Session,
    user_id: str,
    countdown_id: str,
    title: str,
    day,
    today: str,
) -> Optional[dict]:
    row = db.scalar(select(Countdown).where(Countdown.id == countdown_id, Countdown.userId == user_id))
    if row is None:
        return None
    row.title = title
    row.day = day
    row.updatedAt = utcnow()
    db.commit()
    return present_countdown(row, today)


def delete_countdown(db: Session, user_id: str, countdown_id: str) -> bool:
    result = db.execute(delete(Countdown).where(Countdown.id == countdown_id, Countdown.userId == user_id))
    db.commit()
    return result.rowcount > 0
