import json
import re
from typing import Optional

_HEX = re.compile(r"^#[0-9a-f]{6}$")
_COLOR = re.compile(
    r"^(#[0-9a-f]{6}|rgba?\([0-9.,\s%]{1,48}\)|hsla?\([0-9.%\s/]{1,48}\))$"
)
_THEME_KEYS = {
    "--zinc-50",
    "--zinc-100",
    "--zinc-200",
    "--zinc-300",
    "--zinc-400",
    "--zinc-500",
    "--zinc-600",
    "--zinc-700",
    "--zinc-800",
    "--zinc-900",
    "--zinc-950",
    "--page",
    "--glow",
    "--glow-2",
    "--page-dark",
    "--glow-dark",
    "--glow-2-dark",
    "--selection",
    "--selection-ink",
    "--foreground",
}
_COUNTDOWN_STATUS = {"idle", "running", "paused", "done"}
_STOPWATCH_STATUS = {"idle", "running", "paused"}


def _object(value: object, message: str) -> dict:
    if not isinstance(value, dict):
        raise ValueError(message)
    return value


def _number(value: object, low: float, high: float) -> float:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise ValueError("计时不正确")
    if value < low or value > high:
        raise ValueError("计时不正确")
    return value


def _optional_stamp(value: object) -> Optional[float]:
    if value is None:
        return None
    return _number(value, 0, 10**14)


def read_theme(value: object) -> dict:
    raw = _object(value, "主题不正确")
    theme_id = raw.get("id")
    color = raw.get("color")
    variables = raw.get("vars")
    if not isinstance(theme_id, str) or not theme_id.strip() or len(theme_id) > 40:
        raise ValueError("主题不正确")
    if not isinstance(color, str) or _HEX.fullmatch(color) is None:
        raise ValueError("主题不正确")
    if not isinstance(variables, dict) or not variables:
        raise ValueError("主题不正确")
    cleaned: dict[str, str] = {}
    for key, item in variables.items():
        if key not in _THEME_KEYS or not isinstance(item, str) or _COLOR.fullmatch(item) is None:
            raise ValueError("主题不正确")
        cleaned[key] = item
    return {"id": theme_id.strip(), "color": color, "vars": cleaned}


def _countdown(value: object) -> dict:
    raw = _object(value, "计时不正确")
    status = raw.get("status")
    if status not in _COUNTDOWN_STATUS:
        raise ValueError("计时不正确")
    running_since = _optional_stamp(raw.get("runningSince"))
    if status == "running" and running_since is None:
        status = "paused"
    return {
        "hours": int(_number(raw.get("hours"), 0, 99)),
        "minutes": int(_number(raw.get("minutes"), 0, 59)),
        "seconds": int(_number(raw.get("seconds"), 0, 59)),
        "remainingMs": _number(raw.get("remainingMs"), 0, 100 * 3600 * 1000),
        "runningSince": running_since,
        "status": status,
    }


def _stopwatch(value: object) -> dict:
    raw = _object(value, "计时不正确")
    status = raw.get("status")
    if status not in _STOPWATCH_STATUS:
        raise ValueError("计时不正确")
    running_since = _optional_stamp(raw.get("runningSince"))
    if status == "running" and running_since is None:
        status = "paused"
    laps = raw.get("laps")
    if not isinstance(laps, list):
        raise ValueError("计时不正确")
    cleaned = [_number(lap, 0, 10**12) for lap in laps[:20]]
    return {
        "elapsedMs": _number(raw.get("elapsedMs"), 0, 10**12),
        "runningSince": running_since,
        "status": status,
        "laps": cleaned,
    }


def merge_timer(current: object, patch: object) -> dict:
    base = current if isinstance(current, dict) else {}
    incoming = _object(patch, "计时不正确")
    merged = {}
    if "countdown" in base:
        merged["countdown"] = base["countdown"]
    if "stopwatch" in base:
        merged["stopwatch"] = base["stopwatch"]
    if "countdown" in incoming:
        merged["countdown"] = _countdown(incoming["countdown"])
    if "stopwatch" in incoming:
        merged["stopwatch"] = _stopwatch(incoming["stopwatch"])
    if "countdown" not in incoming and "stopwatch" not in incoming:
        raise ValueError("计时不正确")
    return merged


def load_json(raw: Optional[str]) -> Optional[object]:
    if not raw:
        return None
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        return None


def dump_json(value: object) -> str:
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"))
