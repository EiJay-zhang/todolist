import locale
from typing import Optional

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.dates import anniversary_label, days_passed, next_anniversary
from app.models import Anniversary
from app.todos import new_id, utcnow


def _collation_key(title: str) -> str:
    try:
        return locale.strxfrm(title)
    except locale.Error:
        return title


def present_anniversary(row: Anniversary, today: str) -> dict[str, object]:
    date_iso = row.day.isoformat()
    info = next_anniversary(date_iso, today)
    return {
        "id": row.id,
        "title": row.title,
        "date": date_iso,
        "daysPassed": days_passed(date_iso, today),
        "daysUntil": info["daysUntil"],
        "label": anniversary_label(date_iso, today),
    }


def list_anniversaries(db: Session, user_id: str, today: str) -> list[dict[str, object]]:
    rows = db.scalars(select(Anniversary).where(Anniversary.userId == user_id)).all()
    items = [present_anniversary(row, today) for row in rows]
    return sorted(items, key=lambda item: (int(item["daysUntil"]), _collation_key(str(item["title"]))))


def create_anniversary(db: Session, user_id: str, title: str, day, today: str) -> dict[str, object]:
    now = utcnow()
    row = Anniversary(
        id=new_id(),
        title=title,
        day=day,
        createdAt=now,
        updatedAt=now,
        userId=user_id,
    )
    db.add(row)
    db.commit()
    return present_anniversary(row, today)


def update_anniversary(
    db: Session,
    user_id: str,
    anniversary_id: str,
    title: str,
    day,
    today: str,
) -> Optional[dict]:
    row = db.scalar(select(Anniversary).where(Anniversary.id == anniversary_id, Anniversary.userId == user_id))
    if row is None:
        return None
    row.title = title
    row.day = day
    row.updatedAt = utcnow()
    db.commit()
    return present_anniversary(row, today)


def delete_anniversary(db: Session, user_id: str, anniversary_id: str) -> bool:
    result = db.execute(
        delete(Anniversary).where(Anniversary.id == anniversary_id, Anniversary.userId == user_id)
    )
    db.commit()
    return result.rowcount > 0
