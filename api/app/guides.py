import json
from datetime import datetime
from typing import Optional

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.models import Guide
from app.todos import new_id, utcnow
from app.validators import parse_time

_STOP_LIMIT = 30
_STOP_TEXT = 80


def _timestamp(value: datetime) -> str:
    return value.isoformat(timespec="seconds") + "Z"


def read_stops(value: object) -> list[dict[str, str]]:
    if value is None:
        return []
    if not isinstance(value, list):
        raise ValueError("动线不正确")
    if len(value) > _STOP_LIMIT:
        raise ValueError("动线最多 30 个地点")
    stops: list[dict[str, str]] = []
    for item in value:
        if not isinstance(item, dict):
            raise ValueError("动线不正确")
        name = item.get("name")
        via = item.get("via", "")
        if not isinstance(name, str):
            raise ValueError("请填写地方")
        if via is None:
            via = ""
        if not isinstance(via, str):
            raise ValueError("出行方式不正确")
        try:
            clock = parse_time(item.get("time"), required=False)
        except ValueError as exc:
            raise ValueError(str(exc)) from None
        name = name.strip()
        via = via.strip()
        if len(name) > _STOP_TEXT:
            raise ValueError("地方不能超过 80 字")
        if len(via) > _STOP_TEXT:
            raise ValueError("出行方式不能超过 80 字")
        if not name:
            if via or clock is not None:
                raise ValueError("请填写地方")
            continue
        stops.append(
            {
                "name": name,
                "time": "" if clock is None else f"{clock.hour:02d}:{clock.minute:02d}",
                "via": via,
            }
        )
    if stops:
        stops[0]["via"] = ""
    return stops


def _dump_stops(stops: list[dict[str, str]]) -> str:
    return json.dumps(stops, ensure_ascii=False, separators=(",", ":"))


def _load_stops(raw: Optional[str]) -> list[dict[str, str]]:
    if not raw:
        return []
    try:
        return read_stops(json.loads(raw))
    except (ValueError, json.JSONDecodeError):
        return []


def present_guide(row: Guide) -> dict[str, object]:
    return {
        "id": row.id,
        "kind": row.kind,
        "title": row.title,
        "place": row.place,
        "startDate": row.startDate.isoformat() if row.startDate else None,
        "endDate": row.endDate.isoformat() if row.endDate else None,
        "body": row.body,
        "stops": _load_stops(row.stops),
        "updatedAt": _timestamp(row.updatedAt),
    }


def list_guides(db: Session, user_id: str) -> list[dict[str, object]]:
    rows = db.scalars(select(Guide).where(Guide.userId == user_id)).all()
    items = [present_guide(row) for row in rows]
    dated = [item for item in items if item["startDate"]]
    undated = [item for item in items if not item["startDate"]]
    dated.sort(key=lambda item: (str(item["startDate"]), str(item["updatedAt"])), reverse=True)
    undated.sort(key=lambda item: str(item["updatedAt"]), reverse=True)
    return dated + undated


def _check_dates(start, end) -> None:
    if end is not None and start is None:
        raise ValueError("请先选择开始日期")
    if start is not None and end is not None and end < start:
        raise ValueError("结束日期不能早于开始日期")


def create_guide(
    db: Session,
    user_id: str,
    kind: str,
    title: str,
    place: str,
    start,
    end,
    body: str,
    stops: list[dict[str, str]],
) -> dict[str, object]:
    _check_dates(start, end)
    now = utcnow()
    row = Guide(
        id=new_id(),
        kind=kind,
        title=title,
        place=place,
        startDate=start,
        endDate=end,
        body=body,
        stops=_dump_stops(stops),
        createdAt=now,
        updatedAt=now,
        userId=user_id,
    )
    db.add(row)
    db.commit()
    return present_guide(row)


def update_guide(db: Session, user_id: str, guide_id: str, fields: dict) -> Optional[dict]:
    row = db.scalar(select(Guide).where(Guide.id == guide_id, Guide.userId == user_id))
    if row is None:
        return None
    if "kind" in fields:
        row.kind = str(fields["kind"])
    if "title" in fields:
        row.title = str(fields["title"])
    if "place" in fields:
        row.place = str(fields["place"])
    if "body" in fields:
        row.body = str(fields["body"])
    if "stops" in fields:
        row.stops = _dump_stops(list(fields["stops"]))
    start = fields["startDate"] if "startDate" in fields else row.startDate
    end = fields["endDate"] if "endDate" in fields else row.endDate
    _check_dates(start, end)
    if "startDate" in fields:
        row.startDate = fields["startDate"]
    if "endDate" in fields:
        row.endDate = fields["endDate"]
    row.updatedAt = utcnow()
    db.commit()
    return present_guide(row)


def delete_guide(db: Session, user_id: str, guide_id: str) -> bool:
    result = db.execute(delete(Guide).where(Guide.id == guide_id, Guide.userId == user_id))
    db.commit()
    return result.rowcount > 0
