import pytest
from fastapi.testclient import TestClient


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("AUTH_SECRET", "test-secret-must-be-32-characters-min")
    monkeypatch.setenv("COOKIE_SECURE", "false")
    monkeypatch.setenv("DATABASE_URL", f"sqlite+pysqlite:///{tmp_path}/app.db")
    from app import db as db_module

    db_module.reset()
    from app.main import app

    with TestClient(app) as test_client:
        yield test_client
    db_module.reset()


def test_setup_login_todos_and_anniversaries(client: TestClient):
    session = client.get("/api/auth/session")
    assert session.status_code == 200
    assert session.json() == {"email": None, "hasAccount": False, "wechatBound": False}
    assert session.headers["cache-control"] == "no-store"

    blocked = client.get("/api/todos")
    assert blocked.status_code == 401
    assert blocked.json()["error"] == "请先登录"

    bad = client.post("/api/auth/setup", json={"email": "nope", "password": "short", "confirm": "short"})
    assert bad.status_code == 400

    mismatch = client.post(
        "/api/auth/setup",
        json={"email": "me@example.com", "password": "password1", "confirm": "password2"},
    )
    assert mismatch.status_code == 400
    assert mismatch.json()["error"] == "两次密码不一致"

    created = client.post(
        "/api/auth/setup",
        json={"email": " Me@Example.com ", "password": "password1", "confirm": "password1"},
    )
    assert created.status_code == 201
    assert created.json()["ok"] is True
    assert len(created.json()["recoveryCode"]) == 19
    assert "todolist_session" in created.cookies

    again = client.post(
        "/api/auth/setup",
        json={"email": "me@example.com", "password": "password1", "confirm": "password1"},
    )
    assert again.status_code == 409
    assert again.json()["error"] == "这个邮箱已经有账号了"

    logged_in = client.get("/api/auth/session")
    assert logged_in.json()["email"] == "me@example.com"
    assert logged_in.json()["hasAccount"] is True

    missing = client.post("/api/todos", json={"title": "   "})
    assert missing.status_code == 400

    todo = client.post("/api/todos", json={"title": "  买菜  ", "dueDate": "2026-12-10"})
    assert todo.status_code == 201
    item = todo.json()["todo"]
    assert item["title"] == "买菜"
    assert item["done"] is False
    assert item["dueDate"] == "2026-12-10"
    assert item["dueTime"] is None
    assert item["urgency"] == "normal"

    missing_day = client.post("/api/todos", json={"title": "只有钟点", "dueTime": "09:30"})
    assert missing_day.status_code == 400
    bad_time = client.post("/api/todos", json={"title": "坏钟点", "dueDate": "2026-12-10", "dueTime": "25:00"})
    assert bad_time.status_code == 400

    invalid_urgency = client.post("/api/todos", json={"title": "乱标", "urgency": "asap"})
    assert invalid_urgency.status_code == 400

    listed = client.get("/api/todos")
    assert listed.status_code == 200
    assert listed.json()["todos"][0]["id"] == item["id"]

    renamed = client.patch(f"/api/todos/{item['id']}", json={"title": "买水果"})
    assert renamed.json()["todo"]["title"] == "买水果"
    toggled = client.patch(f"/api/todos/{item['id']}", json={"done": True})
    assert toggled.json()["todo"]["done"] is True
    marked = client.patch(f"/api/todos/{item['id']}", json={"urgency": "urgent"})
    assert marked.json()["todo"]["urgency"] == "urgent"

    bad_date = client.post("/api/anniversaries", json={"title": "坏日期", "date": "2026-02-31"})
    assert bad_date.status_code == 400

    anniversary = client.post("/api/anniversaries", json={"title": "结婚", "date": "2020-05-20"})
    assert anniversary.status_code == 201
    saved = anniversary.json()["anniversary"]
    assert saved["date"] == "2020-05-20"
    assert saved["daysPassed"] > 0
    assert saved["daysUntil"] >= 0
    assert saved["label"].startswith("已过 ")
    assert "还有" in saved["label"] or "就是今天" in saved["label"]

    names = [entry["title"] for entry in client.get("/api/anniversaries").json()["anniversaries"]]
    assert names == ["结婚"]

    removed_anniversary = client.delete(f"/api/anniversaries/{saved['id']}")
    assert removed_anniversary.status_code == 200
    removed_todo = client.delete(f"/api/todos/{item['id']}")
    assert removed_todo.status_code == 200
    missing_todo = client.delete("/api/todos/doesnotexist")
    assert missing_todo.status_code == 404

    client.post("/api/auth/logout")
    assert client.get("/api/todos").status_code == 401

    wrong = client.post("/api/auth/login", json={"email": "me@example.com", "password": "password2"})
    assert wrong.status_code == 401
    logged = client.post("/api/auth/login", json={"email": "me@example.com", "password": "password1"})
    assert logged.status_code == 200
    assert client.get("/api/todos").json() == {"todos": []}


def test_each_user_logs_in_to_their_own_list(client: TestClient):
    first = client.post(
        "/api/auth/setup",
        json={"email": "a@example.com", "password": "password1", "confirm": "password1"},
    )
    assert first.status_code == 201
    client.post("/api/todos", json={"title": "甲的待办"})
    client.post("/api/auth/logout")

    second = client.post(
        "/api/auth/setup",
        json={"email": "b@example.com", "password": "password2", "confirm": "password2"},
    )
    assert second.status_code == 201
    assert client.get("/api/auth/session").json()["email"] == "b@example.com"
    assert client.get("/api/todos").json() == {"todos": []}

    client.post("/api/auth/logout")
    logged = client.post("/api/auth/login", json={"email": "a@example.com", "password": "password1"})
    assert logged.status_code == 200
    titles = [entry["title"] for entry in client.get("/api/todos").json()["todos"]]
    assert titles == ["甲的待办"]

    client.post("/api/auth/logout")
    other = client.post("/api/auth/login", json={"email": "b@example.com", "password": "password2"})
    assert other.status_code == 200
    assert client.get("/api/todos").json() == {"todos": []}


def test_open_todos_put_urgent_first(client: TestClient):
    client.post(
        "/api/auth/setup",
        json={"email": "me@example.com", "password": "password1", "confirm": "password1"},
    )
    client.post("/api/todos", json={"title": "后做", "urgency": "normal"})
    client.post("/api/todos", json={"title": "先做", "urgency": "urgent"})
    client.post("/api/todos", json={"title": "接着", "urgency": "high"})
    titles = [entry["title"] for entry in client.get("/api/todos").json()["todos"]]
    assert titles == ["先做", "接着", "后做"]


def test_todo_time_is_a_clock_time(client: TestClient):
    client.post(
        "/api/auth/setup",
        json={"email": "me@example.com", "password": "password1", "confirm": "password1"},
    )
    later = client.post(
        "/api/todos",
        json={"title": "晚上", "dueDate": "2026-12-10", "dueTime": "18:00", "urgency": "normal"},
    )
    assert later.status_code == 201
    earlier = client.post(
        "/api/todos",
        json={"title": "早上", "dueDate": "2026-12-10", "dueTime": "09:05"},
    )
    assert earlier.json()["todo"]["dueTime"] == "09:05"
    titles = [entry["title"] for entry in client.get("/api/todos").json()["todos"]]
    assert titles == ["早上", "晚上"]

    cleared = client.patch(f"/api/todos/{earlier.json()['todo']['id']}", json={"dueTime": ""})
    assert cleared.status_code == 200
    assert cleared.json()["todo"]["dueTime"] is None


def test_change_email_and_password(client: TestClient):
    blocked = client.post(
        "/api/auth/password",
        json={"current": "password1", "password": "password2", "confirm": "password2"},
    )
    assert blocked.status_code == 401

    client.post(
        "/api/auth/setup",
        json={"email": "me@example.com", "password": "password1", "confirm": "password1"},
    )

    wrong_current = client.post(
        "/api/auth/password",
        json={"current": "password2", "password": "password3", "confirm": "password3"},
    )
    assert wrong_current.status_code == 401
    assert wrong_current.json()["error"] == "当前密码不正确"

    mismatch = client.post(
        "/api/auth/password",
        json={"current": "password1", "password": "password2", "confirm": "password3"},
    )
    assert mismatch.status_code == 400
    assert mismatch.json()["error"] == "两次密码不一致"

    same = client.post(
        "/api/auth/password",
        json={"current": "password1", "password": "password1", "confirm": "password1"},
    )
    assert same.status_code == 400

    changed = client.post(
        "/api/auth/password",
        json={"current": "password1", "password": "password2", "confirm": "password2"},
    )
    assert changed.status_code == 200
    client.post("/api/auth/logout")
    assert client.post("/api/auth/login", json={"email": "me@example.com", "password": "password1"}).status_code == 401
    assert client.post("/api/auth/login", json={"email": "me@example.com", "password": "password2"}).status_code == 200

    bad_email = client.post("/api/auth/email", json={"email": "nope", "password": "password2"})
    assert bad_email.status_code == 400

    wrong_password = client.post(
        "/api/auth/email",
        json={"email": "next@example.com", "password": "password1"},
    )
    assert wrong_password.status_code == 401

    renamed = client.post("/api/auth/email", json={"email": " Next@Example.com ", "password": "password2"})
    assert renamed.status_code == 200
    assert renamed.json()["email"] == "next@example.com"
    assert client.get("/api/auth/session").json()["email"] == "next@example.com"

    unchanged = client.post("/api/auth/email", json={"email": "next@example.com", "password": "password2"})
    assert unchanged.status_code == 400


def test_memos(client: TestClient):
    blocked = client.get("/api/memos")
    assert blocked.status_code == 401

    client.post(
        "/api/auth/setup",
        json={"email": "me@example.com", "password": "password1", "confirm": "password1"},
    )

    missing = client.post("/api/memos", json={"title": "   ", "body": "记下"})
    assert missing.status_code == 400
    assert missing.json()["error"] == "请填写标题"

    too_long = client.post("/api/memos", json={"title": "太长", "body": "字" * 8001})
    assert too_long.status_code == 400

    created = client.post("/api/memos", json={"title": "  购物  ", "body": "  牛奶\n面包  "})
    assert created.status_code == 201
    item = created.json()["memo"]
    assert item["title"] == "购物"
    assert item["body"] == "牛奶\n面包"
    assert item["updatedAt"].endswith("Z")

    later = client.post("/api/memos", json={"title": "想法", "body": ""})
    assert later.status_code == 201
    second = later.json()["memo"]
    assert second["body"] == ""

    titles = [entry["title"] for entry in client.get("/api/memos").json()["memos"]]
    assert titles[0] == "想法"

    renamed = client.patch(f"/api/memos/{item['id']}", json={"title": "周末采购", "body": "牛奶"})
    assert renamed.status_code == 200
    assert renamed.json()["memo"]["title"] == "周末采购"
    titles = [entry["title"] for entry in client.get("/api/memos").json()["memos"]]
    assert titles[0] == "周末采购"

    empty_patch = client.patch(f"/api/memos/{item['id']}", json={})
    assert empty_patch.status_code == 400

    removed = client.delete(f"/api/memos/{item['id']}")
    assert removed.status_code == 200
    missing_memo = client.delete("/api/memos/doesnotexist")
    assert missing_memo.status_code == 404
    assert client.get("/api/memos").json()["memos"] == [{"id": second["id"], "title": "想法", "body": "", "updatedAt": second["updatedAt"]}]


def test_notes(client: TestClient):
    blocked = client.get("/api/notes")
    assert blocked.status_code == 401

    client.post(
        "/api/auth/setup",
        json={"email": "me@example.com", "password": "password1", "confirm": "password1"},
    )

    missing = client.post("/api/notes", json={"title": "只有标题", "body": "   "})
    assert missing.status_code == 400
    assert missing.json()["error"] == "请填写内容"

    too_long = client.post("/api/notes", json={"body": "字" * 8001})
    assert too_long.status_code == 400

    created = client.post("/api/notes", json={"title": "  路过  ", "body": "  想到一件事\n先记下来  "})
    assert created.status_code == 201
    item = created.json()["note"]
    assert item["title"] == "路过"
    assert item["body"] == "想到一件事\n先记下来"
    assert item["updatedAt"].endswith("Z")

    later = client.post("/api/notes", json={"body": "没有标题也可以"})
    assert later.status_code == 201
    second = later.json()["note"]
    assert second["title"] == ""

    bodies = [entry["body"] for entry in client.get("/api/notes").json()["notes"]]
    assert bodies[0] == "没有标题也可以"

    renamed = client.patch(f"/api/notes/{item['id']}", json={"title": "", "body": "改过了"})
    assert renamed.status_code == 200
    assert renamed.json()["note"]["title"] == ""
    assert renamed.json()["note"]["body"] == "改过了"

    empty_patch = client.patch(f"/api/notes/{item['id']}", json={})
    assert empty_patch.status_code == 400

    blank = client.patch(f"/api/notes/{item['id']}", json={"body": "  "})
    assert blank.status_code == 400

    removed = client.delete(f"/api/notes/{item['id']}")
    assert removed.status_code == 200
    missing_note = client.delete("/api/notes/doesnotexist")
    assert missing_note.status_code == 404
    assert client.get("/api/notes").json()["notes"] == [
        {"id": second["id"], "title": "", "body": "没有标题也可以", "images": [], "updatedAt": second["updatedAt"]}
    ]


_PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="


def test_note_images(client: TestClient):
    _login(client)
    missing = client.post("/api/notes", json={"body": "", "images": ["not-an-image"]})
    assert missing.status_code == 400

    created = client.post("/api/notes", json={"body": "", "images": [{"dataUrl": _PNG}]})
    assert created.status_code == 201
    item = created.json()["note"]
    assert item["body"] == ""
    assert item["images"][0]["type"] == "image/png"
    image_id = item["images"][0]["id"]

    fetched = client.get(f"/api/notes/{item['id']}/images/{image_id}")
    assert fetched.status_code == 200
    assert fetched.headers["content-type"].startswith("image/png")
    assert fetched.content.startswith(b"\x89PNG")

    kept = client.patch(f"/api/notes/{item['id']}", json={"body": "配了图"})
    assert kept.status_code == 200
    assert kept.json()["note"]["images"][0]["id"] == image_id

    removed = client.patch(f"/api/notes/{item['id']}", json={"images": []})
    assert removed.status_code == 200
    assert removed.json()["note"]["images"] == []
    assert client.get(f"/api/notes/{item['id']}/images/{image_id}").status_code == 404

    again = client.post("/api/notes", json={"images": [{"dataUrl": _PNG}]})
    picture = again.json()["note"]
    exported = client.get("/api/export").json()["notes"]
    saved = next(entry for entry in exported if entry["id"] == picture["id"])
    assert saved["images"][0]["dataUrl"].startswith("data:image/png;base64,")
    assert client.delete(f"/api/notes/{picture['id']}").status_code == 200

    restored = client.post("/api/import", json={"notes": [saved]})
    assert restored.status_code == 200
    assert restored.json()["imported"] == 1
    listed = client.get("/api/notes").json()["notes"]
    assert listed[0]["images"][0]["type"] == "image/png"

    client.post("/api/auth/logout")
    _login(client, "other@example.com")
    hidden = client.get(f"/api/notes/{picture['id']}/images/{saved['images'][0]['id']}")
    assert hidden.status_code == 404


def test_countdowns_count_to_one_date(client: TestClient):
    from datetime import date, timedelta

    today = date.today()
    future = (today + timedelta(days=10)).isoformat()
    past = (today - timedelta(days=3)).isoformat()

    blocked = client.get("/api/countdowns")
    assert blocked.status_code == 401

    client.post(
        "/api/auth/setup",
        json={"email": "me@example.com", "password": "password1", "confirm": "password1"},
    )

    missing = client.post("/api/countdowns", json={"title": "  ", "date": future})
    assert missing.status_code == 400

    created = client.post("/api/countdowns", json={"title": "  出发  ", "date": future})
    assert created.status_code == 201
    item = created.json()["countdown"]
    assert item["title"] == "出发"
    assert item["date"] == future
    assert item["daysUntil"] == 10
    assert item["label"] == "还有 10 天"

    renamed = client.patch(f"/api/countdowns/{item['id']}", json={"title": "回家", "date": past})
    assert renamed.status_code == 200
    assert renamed.json()["countdown"]["title"] == "回家"
    assert renamed.json()["countdown"]["daysUntil"] == -3
    assert renamed.json()["countdown"]["label"] == "已过 3 天"

    removed = client.delete(f"/api/countdowns/{item['id']}")
    assert removed.status_code == 200
    assert client.delete(f"/api/countdowns/{item['id']}").status_code == 404


def test_spans_draw_a_range(client: TestClient):
    from datetime import date, timedelta

    today = date.today()
    start = (today - timedelta(days=9)).isoformat()
    end = (today + timedelta(days=10)).isoformat()
    later_start = (today + timedelta(days=3)).isoformat()
    later_end = (today + timedelta(days=8)).isoformat()

    blocked = client.get("/api/spans")
    assert blocked.status_code == 401

    client.post(
        "/api/auth/setup",
        json={"email": "me@example.com", "password": "password1", "confirm": "password1"},
    )

    missing = client.post("/api/spans", json={"title": "  ", "startDate": start, "endDate": end})
    assert missing.status_code == 400
    backwards = client.post("/api/spans", json={"title": "倒过来", "startDate": end, "endDate": start})
    assert backwards.status_code == 400

    created = client.post("/api/spans", json={"title": "  这段  ", "startDate": start, "endDate": end})
    assert created.status_code == 201
    item = created.json()["span"]
    assert item["title"] == "这段"
    assert item["startDate"] == start
    assert item["endDate"] == end
    assert item["days"] == 19
    assert item["phase"] == "ongoing"
    assert item["progress"] == 47
    assert item["label"] == "已过 9 天，还有 10 天"

    upcoming = client.post("/api/spans", json={"title": "之后", "startDate": later_start, "endDate": later_end})
    assert upcoming.status_code == 201
    titles = [entry["title"] for entry in client.get("/api/spans").json()["spans"]]
    assert titles == ["这段", "之后"]

    renamed = client.patch(
        f"/api/spans/{item['id']}",
        json={"title": "已经结束", "startDate": start, "endDate": (today - timedelta(days=1)).isoformat()},
    )
    assert renamed.status_code == 200
    assert renamed.json()["span"]["phase"] == "ended"
    assert renamed.json()["span"]["label"].startswith("已结束 ")

    removed = client.delete(f"/api/spans/{item['id']}")
    assert removed.status_code == 200
    assert client.delete(f"/api/spans/{item['id']}").status_code == 404


def test_prefs_keep_theme_and_merge_timer(client: TestClient):
    client.post(
        "/api/auth/setup",
        json={"email": "me@example.com", "password": "password1", "confirm": "password1"},
    )
    assert client.get("/api/prefs").json() == {"theme": None, "timer": None}

    theme = {"id": "paper", "color": "#c4a46c", "vars": {"--page": "#f3ecdf"}}
    saved = client.patch("/api/prefs", json={"theme": theme})
    assert saved.status_code == 200
    countdown = {
        "hours": 0,
        "minutes": 1,
        "seconds": 0,
        "remainingMs": 60000,
        "runningSince": None,
        "status": "idle",
    }
    timed = client.patch("/api/prefs", json={"timer": {"countdown": countdown}})
    assert timed.status_code == 200
    prefs = client.get("/api/prefs").json()
    assert prefs["theme"] == theme
    assert prefs["timer"]["countdown"] == countdown
    assert "stopwatch" not in prefs["timer"]

    stopwatch = {"elapsedMs": 1200, "runningSince": None, "status": "paused", "laps": [400]}
    merged = client.patch("/api/prefs", json={"timer": {"stopwatch": stopwatch}})
    assert merged.status_code == 200
    timer = client.get("/api/prefs").json()["timer"]
    assert timer["countdown"] == countdown
    assert timer["stopwatch"] == stopwatch

    tinted = client.patch(
        "/api/prefs",
        json={
            "theme": {
                "id": "mist",
                "color": "#6f8fbf",
                "vars": {"--glow": "hsla(210 40% 58% / 0.42)", "--page": "hsl(210 20% 93%)"},
            }
        },
    )
    assert tinted.status_code == 200
    assert client.get("/api/prefs").json()["theme"]["id"] == "mist"

    kept = client.get("/api/prefs").json()["theme"]
    rejected = client.patch("/api/prefs", json={"theme": {"id": "x", "color": "red", "vars": {}}})
    assert rejected.status_code == 400
    assert client.get("/api/prefs").json()["theme"] == kept


def test_guides(client: TestClient):
    blocked = client.get("/api/guides")
    assert blocked.status_code == 401

    client.post(
        "/api/auth/setup",
        json={"email": "me@example.com", "password": "password1", "confirm": "password1"},
    )

    missing = client.post("/api/guides", json={"title": "   ", "kind": "guide"})
    assert missing.status_code == 400
    assert missing.json()["error"] == "请填写标题"

    bad_kind = client.post("/api/guides", json={"title": "京都", "kind": "trip"})
    assert bad_kind.status_code == 400
    assert bad_kind.json()["error"] == "请选择攻略或计划"

    reversed_dates = client.post(
        "/api/guides",
        json={"title": "京都", "kind": "plan", "startDate": "2026-12-20", "endDate": "2026-12-10"},
    )
    assert reversed_dates.status_code == 400
    assert reversed_dates.json()["error"] == "结束日期不能早于开始日期"

    end_only = client.post("/api/guides", json={"title": "京都", "kind": "plan", "endDate": "2026-12-10"})
    assert end_only.status_code == 400

    long_place = client.post("/api/guides", json={"title": "京都", "kind": "guide", "place": "城" * 81})
    assert long_place.status_code == 400

    created = client.post(
        "/api/guides",
        json={
            "title": "  岚山散步  ",
            "kind": "guide",
            "place": "  京都  ",
            "startDate": "2026-12-01",
            "body": "  先坐火车\n再走路  ",
        },
    )
    assert created.status_code == 201
    item = created.json()["guide"]
    assert item["title"] == "岚山散步"
    assert item["kind"] == "guide"
    assert item["place"] == "京都"
    assert item["startDate"] == "2026-12-01"
    assert item["endDate"] is None
    assert item["body"] == "先坐火车\n再走路"
    assert item["stops"] == []

    plan = client.post(
        "/api/guides",
        json={
            "title": "奈良一日",
            "kind": "plan",
            "place": "奈良",
            "startDate": "2026-12-20",
            "endDate": "2026-12-20",
            "body": "看鹿",
        },
    )
    assert plan.status_code == 201
    trip = plan.json()["guide"]

    loose = client.post("/api/guides", json={"title": "还没定", "kind": "plan", "body": ""})
    assert loose.status_code == 201
    pending = loose.json()["guide"]
    assert pending["startDate"] is None
    assert pending["place"] == ""
    assert pending["stops"] == []

    titles = [entry["title"] for entry in client.get("/api/guides").json()["guides"]]
    assert titles == ["奈良一日", "岚山散步", "还没定"]

    renamed = client.patch(
        f"/api/guides/{item['id']}",
        json={"title": "岚山和清水寺", "place": "京都", "endDate": "2026-12-02", "body": "两天"},
    )
    assert renamed.status_code == 200
    assert renamed.json()["guide"]["title"] == "岚山和清水寺"
    assert renamed.json()["guide"]["endDate"] == "2026-12-02"
    assert renamed.json()["guide"]["startDate"] == "2026-12-01"

    cleared = client.patch(f"/api/guides/{trip['id']}", json={"startDate": None, "endDate": None, "kind": "guide"})
    assert cleared.status_code == 200
    assert cleared.json()["guide"]["kind"] == "guide"
    assert cleared.json()["guide"]["startDate"] is None

    empty_patch = client.patch(f"/api/guides/{item['id']}", json={})
    assert empty_patch.status_code == 400

    removed = client.delete(f"/api/guides/{item['id']}")
    assert removed.status_code == 200
    missing_guide = client.delete("/api/guides/doesnotexist")
    assert missing_guide.status_code == 404
    left = [entry["id"] for entry in client.get("/api/guides").json()["guides"]]
    assert item["id"] not in left
    assert pending["id"] in left
    assert trip["id"] in left


def test_guide_stops(client: TestClient):
    client.post(
        "/api/auth/setup",
        json={"email": "me@example.com", "password": "password1", "confirm": "password1"},
    )

    bad = client.post("/api/guides", json={"title": "京都", "kind": "guide", "stops": "京都站"})
    assert bad.status_code == 400
    assert bad.json()["error"] == "动线不正确"

    missing_name = client.post(
        "/api/guides",
        json={"title": "京都", "kind": "guide", "stops": [{"name": "  ", "via": "步行"}]},
    )
    assert missing_name.status_code == 400
    assert missing_name.json()["error"] == "请填写地方"

    bad_time = client.post(
        "/api/guides",
        json={"title": "京都", "kind": "guide", "stops": [{"name": "京都站", "time": "25:00"}]},
    )
    assert bad_time.status_code == 400

    too_many = client.post(
        "/api/guides",
        json={"title": "京都", "kind": "guide", "stops": [{"name": f"站{index}"} for index in range(31)]},
    )
    assert too_many.status_code == 400

    created = client.post(
        "/api/guides",
        json={
            "title": "岚山",
            "kind": "guide",
            "place": "京都",
            "stops": [
                {"name": " 京都站 ", "via": "忽略", "time": "09:00"},
                {"name": " ", "via": ""},
                {"name": "岚山", "via": " 岚电 ", "time": "10:30"},
                {"name": "渡月桥", "via": "步行"},
            ],
        },
    )
    assert created.status_code == 201
    item = created.json()["guide"]
    route = [
        {"name": "京都站", "time": "09:00", "via": ""},
        {"name": "岚山", "time": "10:30", "via": "岚电"},
        {"name": "渡月桥", "time": "", "via": "步行"},
    ]
    assert item["stops"] == route

    kept = client.patch(f"/api/guides/{item['id']}", json={"title": "岚山一日"})
    assert kept.status_code == 200
    assert kept.json()["guide"]["stops"] == route

    replaced = client.patch(
        f"/api/guides/{item['id']}",
        json={"stops": [{"name": "渡月桥", "time": "12:00", "via": ""}, {"name": "竹林", "via": "步行回去"}]},
    )
    assert replaced.status_code == 200
    assert replaced.json()["guide"]["stops"] == [
        {"name": "渡月桥", "time": "12:00", "via": ""},
        {"name": "竹林", "time": "", "via": "步行回去"},
    ]

    cleared = client.patch(f"/api/guides/{item['id']}", json={"stops": []})
    assert cleared.status_code == 200
    assert cleared.json()["guide"]["stops"] == []


def test_diaries(client: TestClient):
    blocked = client.get("/api/diaries")
    assert blocked.status_code == 401

    client.post(
        "/api/auth/setup",
        json={"email": "me@example.com", "password": "password1", "confirm": "password1"},
    )

    missing = client.post("/api/diaries", json={"date": "2026-12-16", "body": "还行"})
    assert missing.status_code == 400
    assert missing.json()["error"] == "请选择心情"

    unknown = client.post("/api/diaries", json={"mood": "ecstatic", "date": "2026-12-16", "body": "还行"})
    assert unknown.status_code == 400

    bad_day = client.post("/api/diaries", json={"mood": "glad", "date": "2026-02-31", "body": "还行"})
    assert bad_day.status_code == 400

    too_long = client.post("/api/diaries", json={"mood": "glad", "date": "2026-12-16", "body": "字" * 8001})
    assert too_long.status_code == 400

    created = client.post(
        "/api/diaries",
        json={"mood": "glad", "date": "2026-12-01", "body": "  出门走走  "},
    )
    assert created.status_code == 201
    item = created.json()["diary"]
    assert item["mood"] == "glad"
    assert item["date"] == "2026-12-01"
    assert item["body"] == "出门走走"
    assert item["createdAt"].endswith("Z")

    later = client.post("/api/diaries", json={"mood": "down", "date": "2026-12-16", "body": ""})
    assert later.status_code == 201
    second = later.json()["diary"]

    listed = client.get("/api/diaries").json()["diaries"]
    assert [entry["date"] for entry in listed] == ["2026-12-16", "2026-12-01"]

    renamed = client.patch(
        f"/api/diaries/{item['id']}",
        json={"mood": "calm", "date": "2026-12-02", "body": "平静一点"},
    )
    assert renamed.status_code == 200
    assert renamed.json()["diary"]["mood"] == "calm"
    assert renamed.json()["diary"]["date"] == "2026-12-02"

    removed = client.delete(f"/api/diaries/{item['id']}")
    assert removed.status_code == 200
    missing_diary = client.delete("/api/diaries/doesnotexist")
    assert missing_diary.status_code == 404
    assert client.get("/api/diaries").json()["diaries"] == [second]


def test_ledger_import_and_export(client: TestClient):
    blocked = client.get("/api/ledger")
    assert blocked.status_code == 401

    client.post(
        "/api/auth/setup",
        json={"email": "me@example.com", "password": "password1", "confirm": "password1"},
    )

    missing = client.post("/api/ledger", json={"kind": "expense", "date": "2026-12-16", "category": "餐饮"})
    assert missing.status_code == 400

    bad_kind = client.post(
        "/api/ledger",
        json={"kind": "transfer", "amount": "12.50", "date": "2026-12-16", "category": "餐饮"},
    )
    assert bad_kind.status_code == 400

    created = client.post(
        "/api/ledger",
        json={"kind": "expense", "amount": 3550, "date": "2026-12-01", "category": " 餐饮 ", "note": " 午饭 "},
    )
    assert created.status_code == 201
    item = created.json()["entry"]
    assert item["kind"] == "expense"
    assert item["amount"] == 3550
    assert item["category"] == "餐饮"
    assert item["note"] == "午饭"

    income = client.post(
        "/api/ledger",
        json={"kind": "income", "amount": 800000, "date": "2026-12-16", "category": "工资", "note": ""},
    )
    assert income.status_code == 201
    assert income.json()["entry"]["amount"] == 800000

    listed = client.get("/api/ledger?month=2026-12").json()["entries"]
    assert [entry["category"] for entry in listed] == ["工资", "餐饮"]
    assert client.get("/api/ledger?month=2026-11").json()["entries"] == []

    renamed = client.patch(
        f"/api/ledger/{item['id']}",
        json={"kind": "expense", "amount": 4000, "date": "2026-12-02", "category": "交通", "note": ""},
    )
    assert renamed.status_code == 200
    assert renamed.json()["entry"]["amount"] == 4000
    assert renamed.json()["entry"]["category"] == "交通"

    exported = client.get("/api/ledger/export?month=2026-12")
    assert exported.status_code == 200
    assert exported.headers["content-type"].startswith("text/csv")
    text = exported.content.decode("utf-8-sig")
    assert text.splitlines()[0] == "日期,类型,金额,分类,备注"
    assert "2026-12-16,收入,8000.00,工资," in text
    assert "2026-12-02,支出,40.00,交通," in text

    imported = client.post(
        "/api/ledger/import",
        files={
            "file": (
                "账单.csv",
                "日期,类型,金额,分类,备注\n2026-11-02,支出,12.30,日用,纸巾\n2026-11-03,转账,1,其他,\n".encode("gb18030"),
                "text/csv",
            )
        },
    )
    assert imported.status_code == 200
    assert imported.json()["imported"] == 1
    assert imported.json()["skipped"][0]["row"] == 3

    november = client.get("/api/ledger?month=2026-11").json()["entries"]
    assert november[0]["category"] == "日用"
    assert november[0]["amount"] == 1230

    empty = client.post("/api/ledger/import", files={"file": ("空.csv", b"", "text/csv")})
    assert empty.status_code == 400

    removed = client.delete(f"/api/ledger/{item['id']}")
    assert removed.status_code == 200
    assert client.delete("/api/ledger/doesnotexist").status_code == 404


def _login(client: TestClient, email: str = "me@example.com") -> None:
    client.post(
        "/api/auth/setup",
        json={"email": email, "password": "password1", "confirm": "password1"},
    )


def test_repeat_spawns_the_next_todo_and_clear_removes_done(client: TestClient):
    _login(client)
    bad = client.post("/api/todos", json={"title": "浇水", "dueDate": "2026-12-16", "repeat": "yearly"})
    assert bad.status_code == 400

    created = client.post(
        "/api/todos",
        json={"title": "浇水", "dueDate": "2020-01-01", "dueTime": "09:00", "repeat": "daily", "urgency": "high"},
    )
    assert created.status_code == 201
    item = created.json()["todo"]
    assert item["repeat"] == "daily"

    done = client.patch(f"/api/todos/{item['id']}", json={"done": True})
    assert done.status_code == 200
    assert done.json()["todo"]["done"] is True

    from app.dates import today_iso

    listed = client.get("/api/todos").json()["todos"]
    opened = [todo for todo in listed if not todo["done"]]
    assert len(opened) == 1
    assert opened[0]["title"] == "浇水"
    assert opened[0]["dueDate"] == today_iso()
    assert opened[0]["dueTime"] == "09:00"
    assert opened[0]["urgency"] == "high"
    assert opened[0]["repeat"] == "daily"

    again = client.patch(f"/api/todos/{item['id']}", json={"done": True})
    assert again.status_code == 200
    assert len([todo for todo in client.get("/api/todos").json()["todos"] if not todo["done"]]) == 1

    cleared = client.delete("/api/todos/completed")
    assert cleared.status_code == 200
    assert cleared.json()["deleted"] == 1
    assert all(not todo["done"] for todo in client.get("/api/todos").json()["todos"])


def test_search_stays_inside_the_account(client: TestClient):
    blocked = client.get("/api/search?q=买菜")
    assert blocked.status_code == 401

    _login(client)
    empty = client.get("/api/search")
    assert empty.status_code == 400

    client.post("/api/todos", json={"title": "买菜"})
    client.post("/api/memos", json={"title": "清单", "body": "记得买菜"})
    client.post("/api/notes", json={"body": "顺便记下买菜"})
    client.post("/api/diaries", json={"mood": "glad", "date": "2026-12-16", "body": "今天去买菜"})
    client.post("/api/guides", json={"title": "买菜路线", "kind": "guide", "place": "楼下"})
    client.post("/api/todos", json={"title": "100%"})

    found = client.get("/api/search", params={"q": "买菜"}).json()
    assert [item["title"] for item in found["todos"]] == ["买菜"]
    assert found["memos"][0]["title"] == "清单"
    assert "买菜" in found["memos"][0]["excerpt"]
    assert "买菜" in found["notes"][0]["excerpt"]
    assert found["diaries"][0]["date"] == "2026-12-16"
    assert found["guides"][0]["title"] == "买菜路线"

    percent = client.get("/api/search", params={"q": "100%"}).json()["todos"]
    assert [item["title"] for item in percent] == ["100%"]
    assert client.get("/api/search", params={"q": "_"}).json()["todos"] == []

    picture = client.post(
        "/api/notes",
        json={
            "body": "",
            "images": [
                {
                    "dataUrl": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="
                }
            ],
        },
    ).json()["note"]
    by_picture = client.get("/api/search", params={"q": "图片"}).json()["notes"]
    assert [item["id"] for item in by_picture] == [picture["id"]]
    assert by_picture[0]["title"] == "随记"
    assert by_picture[0]["excerpt"] == "图片"
    assert [item["id"] for item in client.get("/api/search", params={"q": "随记"}).json()["notes"]] == [picture["id"]]
    assert client.get("/api/search", params={"q": "买菜"}).json()["notes"][0]["id"] != picture["id"]

    client.post("/api/auth/logout")
    _login(client, "other@example.com")
    hidden = client.get("/api/search", params={"q": "买菜"}).json()
    assert hidden["todos"] == []
    assert hidden["memos"] == []
    assert hidden["notes"] == []
    assert hidden["diaries"] == []
    assert hidden["guides"] == []
    assert client.get("/api/search", params={"q": "图片"}).json()["notes"] == []


def test_export_and_budgets(client: TestClient):
    blocked = client.get("/api/export")
    assert blocked.status_code == 401

    _login(client)
    client.post("/api/todos", json={"title": "买菜", "dueDate": "2026-12-16"})
    missing = client.put("/api/ledger/budgets", json={"category": "  ", "amount": 100})
    assert missing.status_code == 400

    saved = client.put("/api/ledger/budgets", json={"category": " 餐饮 ", "amount": 20000})
    assert saved.status_code == 200
    budget = saved.json()["budget"]
    assert budget["category"] == "餐饮"
    assert budget["amount"] == 20000

    updated = client.put("/api/ledger/budgets", json={"category": "餐饮", "amount": 30000})
    assert updated.json()["budget"]["id"] == budget["id"]
    assert updated.json()["budget"]["amount"] == 30000
    assert len(client.get("/api/ledger/budgets").json()["budgets"]) == 1

    exported = client.get("/api/export")
    assert exported.status_code == 200
    assert exported.headers["content-type"].startswith("application/json")
    payload = exported.json()
    assert payload["todos"][0]["title"] == "买菜"
    assert payload["budgets"][0]["category"] == "餐饮"
    assert "password" not in exported.text

    removed = client.delete(f"/api/ledger/budgets/{budget['id']}")
    assert removed.status_code == 200
    assert client.get("/api/ledger/budgets").json()["budgets"] == []
    assert client.delete(f"/api/ledger/budgets/{budget['id']}").status_code == 404


def test_vault_is_encrypted_and_private(client: TestClient):
    blocked = client.get("/api/vault")
    assert blocked.status_code == 401

    _login(client)
    missing = client.post("/api/vault", json={"name": "邮箱", "account": "me@example.com"})
    assert missing.status_code == 400

    created = client.post(
        "/api/vault",
        json={"name": " 邮箱 ", "account": " me@example.com ", "password": "correct horse", "note": " 备用 "},
    )
    assert created.status_code == 201
    item = created.json()["entry"]
    assert item["name"] == "邮箱"
    assert item["account"] == "me@example.com"
    assert item["password"] == "correct horse"
    assert item["note"] == "备用"

    from sqlalchemy import text

    from app.db import get_engine

    with get_engine().connect() as conn:
        stored = conn.execute(text('SELECT secret FROM "VaultEntry"')).scalar_one()
    assert "correct horse" not in stored

    kept = client.patch(f"/api/vault/{item['id']}", json={"note": "常用"})
    assert kept.status_code == 200
    assert kept.json()["entry"]["password"] == "correct horse"
    assert kept.json()["entry"]["note"] == "常用"

    changed = client.patch(f"/api/vault/{item['id']}", json={"password": "next-secret"})
    assert changed.json()["entry"]["password"] == "next-secret"

    found = client.get("/api/search", params={"q": "邮箱"}).json()["vault"]
    assert found[0]["account"] == "me@example.com"
    assert "password" not in found[0]
    assert client.get("/api/search", params={"q": "next-secret"}).json()["vault"] == []

    exported = client.get("/api/export").json()["vault"]
    assert exported[0]["password"] == "next-secret"

    client.post("/api/auth/logout")
    _login(client, "other@example.com")
    assert client.get("/api/vault").json()["entries"] == []
    assert client.patch(f"/api/vault/{item['id']}", json={"name": "抢走"}).status_code == 404
    assert client.delete(f"/api/vault/{item['id']}").status_code == 404


def test_recovery_code_resets_the_password(client: TestClient):
    created = client.post(
        "/api/auth/setup",
        json={"email": "me@example.com", "password": "password1", "confirm": "password1"},
    )
    code = created.json()["recoveryCode"]
    client.post("/api/auth/logout")
    blocked = client.post("/api/auth/login", json={"email": "me@example.com", "password": "password1"})
    assert blocked.status_code == 200
    client.post("/api/auth/logout")

    wrong = client.post(
        "/api/auth/recover",
        json={"email": "me@example.com", "code": "ZZZZ-ZZZZ-ZZZZ-ZZZZ", "password": "password2", "confirm": "password2"},
    )
    assert wrong.status_code == 401

    reset = client.post(
        "/api/auth/recover",
        json={"email": "me@example.com", "code": code.lower(), "password": "password2", "confirm": "password2"},
    )
    assert reset.status_code == 200
    assert reset.json()["recoveryCode"] != code
    assert client.get("/api/auth/session").json()["email"] == "me@example.com"
    client.post("/api/auth/logout")
    assert client.post("/api/auth/login", json={"email": "me@example.com", "password": "password1"}).status_code == 401
    assert client.post("/api/auth/login", json={"email": "me@example.com", "password": "password2"}).status_code == 200

    fresh = client.post("/api/auth/recovery", json={"password": "password2"})
    assert fresh.status_code == 200
    assert len(fresh.json()["recoveryCode"]) == 19


def test_import_restores_export_without_duplicating(client: TestClient):
    _login(client)
    client.post("/api/todos", json={"title": "买菜", "dueDate": "2026-12-16"})
    client.post("/api/notes", json={"body": "路上想到的"})
    client.post("/api/ledger", json={"kind": "expense", "amount": 1250, "date": "2026-12-16", "category": "餐饮", "note": "午饭"})
    exported = client.get("/api/export").json()
    todo_id = exported["todos"][0]["id"]
    note_id = exported["notes"][0]["id"]
    assert client.delete(f"/api/todos/{todo_id}").status_code == 200
    assert client.delete(f"/api/notes/{note_id}").status_code == 200

    restored = client.post("/api/import", json=exported)
    assert restored.status_code == 200
    assert restored.json()["imported"] == 2
    assert restored.json()["skipped"] >= 1
    titles = [item["title"] for item in client.get("/api/todos").json()["todos"]]
    assert titles == ["买菜"]
    assert client.get("/api/notes").json()["notes"][0]["body"] == "路上想到的"

    again = client.post("/api/import", json=exported)
    assert again.json()["imported"] == 0
    assert len(client.get("/api/todos").json()["todos"]) == 1
    assert len(client.get("/api/notes").json()["notes"]) == 1

    found = client.get("/api/search", params={"q": "午饭"}).json()["ledger"]
    assert found[0]["category"] == "餐饮"


def test_editing_a_repeat_changes_the_next_one_and_can_stop(client: TestClient):
    _login(client)
    created = client.post(
        "/api/todos",
        json={"title": "浇水", "dueDate": "2020-01-01", "repeat": "daily"},
    )
    item = created.json()["todo"]
    client.patch(f"/api/todos/{item['id']}", json={"done": True})
    opened = [todo for todo in client.get("/api/todos").json()["todos"] if not todo["done"]][0]
    renamed = client.patch(f"/api/todos/{opened['id']}", json={"title": "浇花"})
    assert renamed.status_code == 200
    client.patch(f"/api/todos/{opened['id']}", json={"done": True})
    following = [todo for todo in client.get("/api/todos").json()["todos"] if not todo["done"]]
    assert following[0]["title"] == "浇花"

    stopped = client.patch(f"/api/todos/{following[0]['id']}", json={"repeat": "none"})
    assert stopped.json()["todo"]["repeat"] == "none"
    client.patch(f"/api/todos/{following[0]['id']}", json={"done": True})
    assert [todo for todo in client.get("/api/todos").json()["todos"] if not todo["done"]] == []


def test_bearer_token_logs_in_without_cookie(client: TestClient):
    created = client.post(
        "/api/auth/setup",
        json={"email": "me@example.com", "password": "password1", "confirm": "password1"},
    )
    token = created.json()["token"]
    assert token
    client.post("/api/auth/logout")
    blocked = client.get("/api/todos")
    assert blocked.status_code == 401

    listed = client.get("/api/todos", headers={"Authorization": f"Bearer {token}"})
    assert listed.status_code == 200
    session = client.get("/api/auth/session", headers={"Authorization": f"Bearer {token}"})
    assert session.json()["email"] == "me@example.com"
    assert session.json()["wechatBound"] is False


def test_wechat_login_bind_and_miniprogram_search(client: TestClient, monkeypatch):
    monkeypatch.setattr("app.wechat.exchange_code", lambda code: f"openid-{code}")

    missing = client.post("/api/auth/wechat", json={"code": "fresh"})
    assert missing.status_code == 200
    assert missing.json() == {"ok": False, "needBind": True}

    created = client.post(
        "/api/auth/wechat/setup",
        json={
            "code": "fresh",
            "email": "wx@example.com",
            "password": "password1",
            "confirm": "password1",
        },
    )
    assert created.status_code == 201
    token = created.json()["token"]
    assert created.json()["email"] == "wx@example.com"
    client.post("/api/auth/logout")

    logged = client.post("/api/auth/wechat", json={"code": "fresh"})
    assert logged.status_code == 200
    assert logged.json()["ok"] is True
    assert logged.json()["email"] == "wx@example.com"

    client.post("/api/auth/logout")
    client.post(
        "/api/auth/setup",
        json={"email": "web@example.com", "password": "password1", "confirm": "password1"},
    )
    bound = client.post("/api/auth/wechat/bind", json={"code": "other", "email": "web@example.com", "password": "password1"})
    assert bound.status_code == 200
    session = client.get("/api/auth/session")
    assert session.json()["wechatBound"] is True

    client.post("/api/vault", json={"name": "邮箱", "account": "web@example.com", "password": "secret"})
    web_found = client.get("/api/search", params={"q": "邮箱"}).json()["vault"]
    assert web_found[0]["name"] == "邮箱"
    mini_found = client.get(
        "/api/search",
        params={"q": "邮箱"},
        headers={"X-Client": "miniprogram"},
    ).json()
    assert mini_found["vault"] == []

    client.post("/api/auth/logout")
    again = client.get("/api/todos", headers={"Authorization": f"Bearer {token}"})
    assert again.status_code == 200

