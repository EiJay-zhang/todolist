import locale
from typing import Optional

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.dates import days_between, span_status
from app.models import Span
from app.todos import new_id, utcnow


def _collation_key(title: str) -> str:
    try:
        return locale.strxfrm(title)
    except locale.Error:
        return title


def present_span(row: Span, today: str) -> dict[str, object]:
    start_iso = row.startDay.isoformat()
    end_iso = row.endDay.isoformat()
    status = span_status(start_iso, end_iso, today)
    return {
        "id": row.id,
        "title": row.title,
        "startDate": start_iso,
        "endDate": end_iso,
        **status,
    }


def list_spans(db: Session, user_id: str, today: str) -> list[dict[str, object]]:
    rows = db.scalars(select(Span).where(Span.userId == user_id)).all()
    items = [present_span(row, today) for row in rows]

    def sort_key(item: dict[str, object]) -> tuple:
        title = _collation_key(str(item["title"]))
        start = str(item["startDate"])
        end = str(item["endDate"])
        phase = item["phase"]
        if phase == "ongoing":
            return (0, days_between(today, end), title)
        if phase == "upcoming":
            return (1, days_between(today, start), title)
        return (2, days_between(end, today), title)

    return sorted(items, key=sort_key)


def create_span(db: Session, user_id: str, title: str, start, end, today: str) -> dict[str, object]:
    now = utcnow()
    row = Span(
        id=new_id(),
        title=title,
        startDay=start,
        endDay=end,
        createdAt=now,
        updatedAt=now,
        userId=user_id,
    )
    db.add(row)
    db.commit()
    return present_span(row, today)


def update_span(
    db: Session,
    user_id: str,
    span_id: str,
    title: str,
    start,
    end,
    today: str,
) -> Optional[dict]:
    row = db.scalar(select(Span).where(Span.id == span_id, Span.userId == user_id))
    if row is None:
        return None
    row.title = title
    row.startDay = start
    row.endDay = end
    row.updatedAt = utcnow()
    db.commit()
    return present_span(row, today)


def delete_span(db: Session, user_id: str, span_id: str) -> bool:
    result = db.execute(delete(Span).where(Span.id == span_id, Span.userId == user_id))
    db.commit()
    return result.rowcount > 0
