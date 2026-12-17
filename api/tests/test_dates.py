from datetime import date

from app.dates import (
    anniversary_label,
    countdown_label,
    days_between,
    days_passed,
    next_anniversary,
    next_occurrence,
    occurrence_in_year,
    span_status,
)


def test_leap_day_clamps_in_non_leap_year():
    assert occurrence_in_year(2021, 2, 29) == "2021-02-28"


def test_next_anniversary_rolls_to_following_year():
    info = next_anniversary("2020-02-29", "2021-03-01")
    assert info["nextDate"] == "2022-02-28"
    assert info["years"] == 2
    assert info["daysUntil"] > 0


def test_label_on_the_day_and_before():
    passed = days_between("2020-05-20", "2026-05-20")
    assert anniversary_label("2020-05-20", "2026-05-20") == f"已过 {passed} 天，就是今天"
    assert days_passed("2026-12-31", "2026-12-10") == 0
    assert anniversary_label("2026-12-31", "2026-12-10") == "已过 0 天，还有 21 天"


def test_countdown_is_a_single_date():
    assert countdown_label("2026-12-20", "2026-12-10") == "还有 10 天"
    assert countdown_label("2026-12-10", "2026-12-10") == "就是今天"
    assert countdown_label("2026-12-01", "2026-12-10") == "已过 9 天"


def test_span_marks_today_on_the_line():
    ongoing = span_status("2026-12-01", "2026-12-20", "2026-12-10")
    assert ongoing["phase"] == "ongoing"
    assert ongoing["days"] == 19
    assert ongoing["progress"] == 47
    assert ongoing["label"] == "已过 9 天，还有 10 天"

    assert span_status("2026-12-20", "2026-12-25", "2026-12-10") == {
        "days": 5,
        "progress": 0,
        "phase": "upcoming",
        "label": "还有 10 天开始，跨度 5 天",
    }
    assert span_status("2026-12-01", "2026-12-05", "2026-12-10")["label"] == "已结束 5 天，跨度 4 天"
    assert span_status("2026-12-10", "2026-12-10", "2026-12-10")["label"] == "就是今天"
    assert span_status("2026-12-10", "2026-12-20", "2026-12-10")["label"] == "今天开始，还有 10 天"
    assert span_status("2026-12-01", "2026-12-10", "2026-12-10")["label"] == "今天结束，已过 9 天"


def test_next_occurrence_keeps_the_day_and_skips_the_past():
    today = date(2026, 12, 17)
    assert next_occurrence(date(2026, 12, 16), "daily", today) == date(2026, 12, 17)
    assert next_occurrence(date(2026, 12, 17), "daily", today) == date(2026, 12, 18)
    assert next_occurrence(date(2026, 12, 1), "weekly", today) == date(2026, 12, 22)
    assert next_occurrence(date(2026, 1, 31), "monthly", date(2026, 3, 1)) == date(2026, 3, 31)
    assert next_occurrence(date(2024, 1, 31), "monthly", date(2024, 2, 1)) == date(2024, 2, 29)


def test_same_year_today_has_no_year_count():
    today = date.today().isoformat()
    year = today[:4]
    assert anniversary_label(today, today) == "已过 0 天，就是今天"
    assert year == today[:4]
