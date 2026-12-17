import calendar
from datetime import date, datetime, timedelta


def today_iso() -> str:
    return datetime.now().astimezone().date().isoformat()


def occurrence_in_year(year: int, month: int, day: int) -> str:
    last_day = calendar.monthrange(year, month)[1]
    clamped = min(day, last_day)
    return f"{year:04d}-{month:02d}-{clamped:02d}"


def days_between(from_iso: str, to_iso: str) -> int:
    from_year, from_month, from_day = (int(part) for part in from_iso.split("-"))
    to_year, to_month, to_day = (int(part) for part in to_iso.split("-"))
    start = date(from_year, from_month, from_day)
    end = date(to_year, to_month, to_day)
    return (end - start).days


def next_anniversary(date_iso: str, today: str) -> dict:
    year, month, day = (int(part) for part in date_iso.split("-"))
    next_year = int(today[:4])
    next_date = occurrence_in_year(next_year, month, day)
    if next_date < today:
        next_year += 1
        next_date = occurrence_in_year(next_year, month, day)
    return {
        "nextDate": next_date,
        "daysUntil": days_between(today, next_date),
        "years": next_year - year,
    }


def days_passed(date_iso: str, today: str) -> int:
    passed = days_between(date_iso, today)
    return passed if passed > 0 else 0


def countdown_label(date_iso: str, today: str) -> str:
    remaining = days_between(today, date_iso)
    if remaining > 0:
        return f"还有 {remaining} 天"
    if remaining == 0:
        return "就是今天"
    return f"已过 {-remaining} 天"


def span_status(start_iso: str, end_iso: str, today: str) -> dict[str, object]:
    total = days_between(start_iso, end_iso)
    until_start = days_between(today, start_iso)
    until_end = days_between(today, end_iso)
    if until_start > 0:
        label = f"还有 {until_start} 天" if total == 0 else f"还有 {until_start} 天开始，跨度 {total} 天"
        return {"days": total, "progress": 0, "phase": "upcoming", "label": label}
    if until_end < 0:
        ended = -until_end
        label = f"已结束 {ended} 天" if total == 0 else f"已结束 {ended} 天，跨度 {total} 天"
        return {"days": total, "progress": 100, "phase": "ended", "label": label}
    if total == 0:
        return {"days": 0, "progress": 100, "phase": "ongoing", "label": "就是今天"}
    elapsed = days_between(start_iso, today)
    progress = round(elapsed * 100 / total)
    if elapsed == 0:
        label = f"今天开始，还有 {until_end} 天"
    elif until_end == 0:
        label = f"今天结束，已过 {elapsed} 天"
    else:
        label = f"已过 {elapsed} 天，还有 {until_end} 天"
    return {"days": total, "progress": progress, "phase": "ongoing", "label": label}


def advance_date(day: date, repeat: str, anchor_day: int) -> date:
    if repeat == "daily":
        return day + timedelta(days=1)
    if repeat == "weekly":
        return day + timedelta(days=7)
    if repeat == "monthly":
        year = day.year
        month = day.month + 1
        if month == 13:
            year += 1
            month = 1
        last = calendar.monthrange(year, month)[1]
        return date(year, month, min(anchor_day, last))
    raise ValueError("重复方式不正确")


def next_occurrence(day: date, repeat: str, today: date) -> date:
    anchor = day.day
    cursor = day
    for _ in range(4800):
        cursor = advance_date(cursor, repeat, anchor)
        if cursor >= today:
            return cursor
    return cursor


def anniversary_label(date_iso: str, today: str) -> str:
    passed = days_passed(date_iso, today)
    days_until = int(next_anniversary(date_iso, today)["daysUntil"])
    if days_until == 0:
        return f"已过 {passed} 天，就是今天"
    return f"已过 {passed} 天，还有 {days_until} 天"
