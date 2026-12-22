import re
from typing import Optional
from urllib.parse import quote

from fastapi import APIRouter, Depends, File, Query, Request, Response, UploadFile
from sqlalchemy.orm import Session

from app.anniversaries import (
    create_anniversary,
    delete_anniversary,
    list_anniversaries,
    update_anniversary,
)
from app.countdowns import create_countdown, delete_countdown, list_countdowns, update_countdown
from app.dates import today_iso
from app.db import get_db
from app.errors import ApiError
from app.exporting import export_account
from app.importing import import_account
from app.guides import create_guide, delete_guide, list_guides, read_stops, update_guide
from app.ledger import (
    create_entry,
    delete_budget,
    delete_entry,
    export_csv,
    import_csv,
    list_budgets,
    list_categories,
    list_entries,
    parse_month,
    read_category,
    read_cents,
    read_kind,
    read_note,
    save_budget,
    update_entry,
)
from app.memos import create_memo, delete_memo, list_memos, update_memo
from app.notes import create_note, delete_note, list_notes, load_image, parse_images, update_note
from app.diaries import create_diary, delete_diary, list_diaries, read_diary, read_mood, update_diary
from app.prefs import dump_json, load_json, merge_timer, read_theme
from app.search import read_query, search_account
from app.spans import create_span, delete_span, list_spans, update_span
from app.security import (
    change_email,
    change_password,
    clear_session_cookie,
    current_user,
    json_object,
    login_account,
    recover_account,
    replace_recovery_code,
    require_user,
    session_payload,
    set_session_cookie,
    setup_account,
)
from app.session import encrypt_session
from app.wechat import (
    read_code,
    read_wechat_credentials,
    wechat_attach,
    wechat_bind,
    wechat_login,
    wechat_setup,
)
from app.vault import (
    create_entry as create_vault_entry,
    delete_entry as delete_vault_entry,
    list_entries as list_vault_entries,
    read_account,
    read_name,
    read_secret,
    read_vault_note,
    update_entry as update_vault_entry,
)
from app.todos import (
    create_todo,
    delete_completed,
    delete_todo,
    list_todos,
    read_repeat,
    read_urgency,
    update_todo,
    utcnow,
)
from app.validators import (
    normalize_email,
    parse_date,
    parse_time,
    read_body,
    read_password,
    read_place,
    read_title,
)

router = APIRouter()
_ID = re.compile(r"^[A-Za-z0-9]+$")


def _valid_id(value: str) -> bool:
    return len(value) <= 64 and _ID.fullmatch(value) is not None


def _auth_ok(response: Response, user_id: str, extra: Optional[dict] = None) -> dict:
    set_session_cookie(response, user_id)
    payload = {"ok": True, "token": encrypt_session(user_id)}
    if extra:
        payload.update(extra)
    return payload


@router.get("/auth/session")
def read_session(request: Request, db: Session = Depends(get_db)):
    return session_payload(db, current_user(request, db))


@router.post("/auth/setup")
async def setup(request: Request, response: Response, db: Session = Depends(get_db)):
    body = await json_object(request)
    user, code = setup_account(
        db,
        normalize_email(body.get("email")),
        read_password(body.get("password")),
        read_password(body.get("confirm")),
    )
    response.status_code = 201
    return _auth_ok(response, user.id, {"recoveryCode": code})


@router.post("/auth/login")
async def login(request: Request, response: Response, db: Session = Depends(get_db)):
    body = await json_object(request)
    user = login_account(db, normalize_email(body.get("email")), read_password(body.get("password")))
    return _auth_ok(response, user.id)


@router.post("/auth/recover")
async def recover(request: Request, response: Response, db: Session = Depends(get_db)):
    body = await json_object(request)
    user, code = recover_account(
        db,
        normalize_email(body.get("email")),
        read_password(body.get("code")),
        read_password(body.get("password")),
        read_password(body.get("confirm")),
    )
    return _auth_ok(response, user.id, {"recoveryCode": code})


@router.post("/auth/wechat")
async def wechat_auth(request: Request, response: Response, db: Session = Depends(get_db)):
    body = await json_object(request)
    user = wechat_login(db, read_code(body.get("code")))
    if user is None:
        return {"ok": False, "needBind": True}
    return _auth_ok(response, user.id, {"email": user.email})


@router.post("/auth/wechat/bind")
async def wechat_bind_account(request: Request, response: Response, db: Session = Depends(get_db)):
    body = await json_object(request)
    code, email, password = read_wechat_credentials(body)
    user = wechat_bind(db, code, email, password)
    return _auth_ok(response, user.id, {"email": user.email})


@router.post("/auth/wechat/setup")
async def wechat_setup_account(request: Request, response: Response, db: Session = Depends(get_db)):
    body = await json_object(request)
    code, email, password = read_wechat_credentials(body)
    user, recovery = wechat_setup(db, code, email, password, read_password(body.get("confirm")))
    response.status_code = 201
    return _auth_ok(response, user.id, {"email": user.email, "recoveryCode": recovery})


@router.post("/auth/wechat/attach")
async def wechat_attach_account(request: Request, db: Session = Depends(get_db)):
    user = require_user(request, db)
    body = await json_object(request)
    updated = wechat_attach(db, user, read_code(body.get("code")))
    return {"ok": True, "wechatBound": bool(updated.wechatOpenId)}


@router.post("/auth/recovery")
async def refresh_recovery(request: Request, db: Session = Depends(get_db)):
    user = require_user(request, db)
    body = await json_object(request)
    code = replace_recovery_code(db, user, read_password(body.get("password")))
    return {"recoveryCode": code}


@router.post("/auth/logout")
def logout(response: Response):
    clear_session_cookie(response)
    return {"ok": True}


@router.post("/auth/email")
async def update_email(request: Request, db: Session = Depends(get_db)):
    user = require_user(request, db)
    body = await json_object(request)
    updated = change_email(
        db,
        user,
        normalize_email(body.get("email")),
        read_password(body.get("password")),
    )
    return {"email": updated.email}


@router.post("/auth/password")
async def update_password(request: Request, db: Session = Depends(get_db)):
    user = require_user(request, db)
    body = await json_object(request)
    change_password(
        db,
        user,
        read_password(body.get("current")),
        read_password(body.get("password")),
        read_password(body.get("confirm")),
    )
    return {"ok": True}


@router.get("/prefs")
def get_prefs(request: Request, db: Session = Depends(get_db)):
    user = require_user(request, db)
    return {"theme": load_json(user.theme), "timer": load_json(user.timer)}


@router.patch("/prefs")
async def patch_prefs(request: Request, db: Session = Depends(get_db)):
    user = require_user(request, db)
    body = await json_object(request)
    if "theme" not in body and "timer" not in body:
        raise ApiError("没有要修改的内容", 400)
    try:
        if "theme" in body:
            theme = body.get("theme")
            user.theme = None if theme is None else dump_json(read_theme(theme))
        if "timer" in body:
            user.timer = dump_json(merge_timer(load_json(user.timer), body.get("timer")))
    except ValueError as exc:
        raise ApiError(str(exc), 400) from None
    user.updatedAt = utcnow()
    db.commit()
    return {"ok": True}


@router.get("/search")
def search(request: Request, q: str = Query(default=""), db: Session = Depends(get_db)):
    user = require_user(request, db)
    try:
        query = read_query(q)
    except ValueError as exc:
        raise ApiError(str(exc), 400) from None
    include_vault = (request.headers.get("x-client") or "").lower() != "miniprogram"
    return search_account(db, user.id, query, include_vault=include_vault)


@router.get("/export")
def export_data(request: Request, db: Session = Depends(get_db)):
    user = require_user(request, db)
    payload = export_account(db, user.id)
    return Response(
        content=payload,
        media_type="application/json; charset=utf-8",
        headers={"Content-Disposition": f"attachment; filename*=UTF-8''{quote('记事.json')}"},
    )


@router.post("/import")
async def import_data(request: Request, db: Session = Depends(get_db)):
    user = require_user(request, db)
    body = await json_object(request)
    try:
        return import_account(db, user.id, body)
    except ValueError as exc:
        raise ApiError(str(exc), 400) from None


@router.get("/todos")
def get_todos(request: Request, db: Session = Depends(get_db)):
    user = require_user(request, db)
    return {"todos": list_todos(db, user.id)}


@router.post("/todos")
async def post_todo(request: Request, response: Response, db: Session = Depends(get_db)):
    user = require_user(request, db)
    body = await json_object(request)
    title = read_title(body.get("title"))
    if not title:
        raise ApiError("请填写待办", 400)
    try:
        due_date = parse_date(body.get("dueDate"), required=False)
        due_time = parse_time(body.get("dueTime"), required=False)
        urgency = read_urgency(body.get("urgency"), default=True)
        repeat = read_repeat(body.get("repeat"), default=True)
    except ValueError as exc:
        raise ApiError(str(exc), 400) from None
    if due_time is not None and due_date is None:
        raise ApiError("请先选择日期", 400)
    todo = create_todo(db, user.id, title, due_date, due_time, urgency, repeat)
    response.status_code = 201
    return {"todo": todo}


@router.patch("/todos/{todo_id}")
async def patch_todo(todo_id: str, request: Request, db: Session = Depends(get_db)):
    user = require_user(request, db)
    if not _valid_id(todo_id):
        raise ApiError("找不到这条待办", 404)
    body = await json_object(request)
    fields: dict[str, object] = {}
    if "title" in body:
        title = read_title(body.get("title"))
        if not title:
            raise ApiError("请填写待办", 400)
        fields["title"] = title
    if "done" in body:
        done = body.get("done")
        if not isinstance(done, bool):
            raise ApiError("完成状态不正确", 400)
        fields["done"] = done
    if "urgency" in body:
        try:
            fields["urgency"] = read_urgency(body.get("urgency"), default=False)
        except ValueError as exc:
            raise ApiError(str(exc), 400) from None
    if "repeat" in body:
        try:
            fields["repeat"] = read_repeat(body.get("repeat"), default=False)
        except ValueError as exc:
            raise ApiError(str(exc), 400) from None
    if "dueDate" in body or "dueTime" in body:
        try:
            if "dueDate" in body:
                fields["dueDate"] = parse_date(body.get("dueDate"), required=False)
            if "dueTime" in body:
                fields["dueTime"] = parse_time(body.get("dueTime"), required=False)
        except ValueError as exc:
            raise ApiError(str(exc), 400) from None
    if not fields:
        raise ApiError("没有要修改的内容", 400)
    try:
        todo = update_todo(db, user.id, todo_id, fields)
    except ValueError as exc:
        raise ApiError(str(exc), 400) from None
    if todo is None:
        raise ApiError("找不到这条待办", 404)
    return {"todo": todo}


@router.delete("/todos/completed")
def remove_completed_todos(request: Request, db: Session = Depends(get_db)):
    user = require_user(request, db)
    return {"deleted": delete_completed(db, user.id)}


@router.delete("/todos/{todo_id}")
def remove_todo(todo_id: str, request: Request, db: Session = Depends(get_db)):
    user = require_user(request, db)
    if not _valid_id(todo_id):
        raise ApiError("找不到这条待办", 404)
    if not delete_todo(db, user.id, todo_id):
        raise ApiError("找不到这条待办", 404)
    return {"ok": True}


@router.get("/anniversaries")
def get_anniversaries(request: Request, db: Session = Depends(get_db)):
    user = require_user(request, db)
    today = today_iso()
    return {"today": today, "anniversaries": list_anniversaries(db, user.id, today)}


@router.post("/anniversaries")
async def post_anniversary(request: Request, response: Response, db: Session = Depends(get_db)):
    user = require_user(request, db)
    body = await json_object(request)
    title = read_title(body.get("title"))
    if not title:
        raise ApiError("请填写名称", 400)
    try:
        day = parse_date(body.get("date"), required=True)
    except ValueError as exc:
        raise ApiError(str(exc), 400) from None
    if day is None:
        raise ApiError("请选择日期", 400)
    today = today_iso()
    anniversary = create_anniversary(db, user.id, title, day, today)
    response.status_code = 201
    return {"anniversary": anniversary}


@router.patch("/anniversaries/{anniversary_id}")
async def patch_anniversary(anniversary_id: str, request: Request, db: Session = Depends(get_db)):
    user = require_user(request, db)
    if not _valid_id(anniversary_id):
        raise ApiError("找不到这个纪念日", 404)
    body = await json_object(request)
    title = read_title(body.get("title"))
    if not title:
        raise ApiError("请填写名称", 400)
    try:
        day = parse_date(body.get("date"), required=True)
    except ValueError as exc:
        raise ApiError(str(exc), 400) from None
    if day is None:
        raise ApiError("请选择日期", 400)
    today = today_iso()
    anniversary = update_anniversary(db, user.id, anniversary_id, title, day, today)
    if anniversary is None:
        raise ApiError("找不到这个纪念日", 404)
    return {"anniversary": anniversary}


@router.delete("/anniversaries/{anniversary_id}")
def remove_anniversary(anniversary_id: str, request: Request, db: Session = Depends(get_db)):
    user = require_user(request, db)
    if not _valid_id(anniversary_id):
        raise ApiError("找不到这个纪念日", 404)
    if not delete_anniversary(db, user.id, anniversary_id):
        raise ApiError("找不到这个纪念日", 404)
    return {"ok": True}


@router.get("/countdowns")
def get_countdowns(request: Request, db: Session = Depends(get_db)):
    user = require_user(request, db)
    today = today_iso()
    return {"today": today, "countdowns": list_countdowns(db, user.id, today)}


@router.post("/countdowns")
async def post_countdown(request: Request, response: Response, db: Session = Depends(get_db)):
    user = require_user(request, db)
    body = await json_object(request)
    title = read_title(body.get("title"))
    if not title:
        raise ApiError("请填写名称", 400)
    try:
        day = parse_date(body.get("date"), required=True)
    except ValueError as exc:
        raise ApiError(str(exc), 400) from None
    if day is None:
        raise ApiError("请选择日期", 400)
    today = today_iso()
    countdown = create_countdown(db, user.id, title, day, today)
    response.status_code = 201
    return {"countdown": countdown}


@router.patch("/countdowns/{countdown_id}")
async def patch_countdown(countdown_id: str, request: Request, db: Session = Depends(get_db)):
    user = require_user(request, db)
    if not _valid_id(countdown_id):
        raise ApiError("找不到这个倒计时", 404)
    body = await json_object(request)
    title = read_title(body.get("title"))
    if not title:
        raise ApiError("请填写名称", 400)
    try:
        day = parse_date(body.get("date"), required=True)
    except ValueError as exc:
        raise ApiError(str(exc), 400) from None
    if day is None:
        raise ApiError("请选择日期", 400)
    today = today_iso()
    countdown = update_countdown(db, user.id, countdown_id, title, day, today)
    if countdown is None:
        raise ApiError("找不到这个倒计时", 404)
    return {"countdown": countdown}


@router.delete("/countdowns/{countdown_id}")
def remove_countdown(countdown_id: str, request: Request, db: Session = Depends(get_db)):
    user = require_user(request, db)
    if not _valid_id(countdown_id):
        raise ApiError("找不到这个倒计时", 404)
    if not delete_countdown(db, user.id, countdown_id):
        raise ApiError("找不到这个倒计时", 404)
    return {"ok": True}


def _span_dates(body: dict) -> tuple:
    try:
        start = parse_date(body.get("startDate"), required=True)
        end = parse_date(body.get("endDate"), required=True)
    except ValueError as exc:
        raise ApiError(str(exc), 400) from None
    if start is None or end is None:
        raise ApiError("请选择日期", 400)
    if end < start:
        raise ApiError("结束日期不能早于开始日期", 400)
    return start, end


@router.get("/spans")
def get_spans(request: Request, db: Session = Depends(get_db)):
    user = require_user(request, db)
    today = today_iso()
    return {"today": today, "spans": list_spans(db, user.id, today)}


@router.post("/spans")
async def post_span(request: Request, response: Response, db: Session = Depends(get_db)):
    user = require_user(request, db)
    body = await json_object(request)
    title = read_title(body.get("title"))
    if not title:
        raise ApiError("请填写名称", 400)
    start, end = _span_dates(body)
    today = today_iso()
    span = create_span(db, user.id, title, start, end, today)
    response.status_code = 201
    return {"span": span}


@router.patch("/spans/{span_id}")
async def patch_span(span_id: str, request: Request, db: Session = Depends(get_db)):
    user = require_user(request, db)
    if not _valid_id(span_id):
        raise ApiError("找不到这条跨度", 404)
    body = await json_object(request)
    title = read_title(body.get("title"))
    if not title:
        raise ApiError("请填写名称", 400)
    start, end = _span_dates(body)
    today = today_iso()
    span = update_span(db, user.id, span_id, title, start, end, today)
    if span is None:
        raise ApiError("找不到这条跨度", 404)
    return {"span": span}


@router.delete("/spans/{span_id}")
def remove_span(span_id: str, request: Request, db: Session = Depends(get_db)):
    user = require_user(request, db)
    if not _valid_id(span_id):
        raise ApiError("找不到这条跨度", 404)
    if not delete_span(db, user.id, span_id):
        raise ApiError("找不到这条跨度", 404)
    return {"ok": True}


def _memo_body(value: object) -> str:
    try:
        return read_body(value)
    except ValueError as exc:
        raise ApiError(str(exc), 400) from None


def _note_text(value: object) -> str:
    try:
        return read_body(value)
    except ValueError as exc:
        raise ApiError(str(exc), 400) from None


def _note_images(value: object, *, allow_ids: bool) -> list[dict[str, object]]:
    try:
        return parse_images(value, allow_ids=allow_ids)
    except ValueError as exc:
        raise ApiError(str(exc), 400) from None


def _vault_fields(body: dict[str, object], *, creating: bool) -> dict[str, object]:
    fields: dict[str, object] = {}
    try:
        if creating or "name" in body:
            fields["name"] = read_name(body.get("name"))
        if creating or "account" in body:
            fields["account"] = read_account(body.get("account"))
        if creating or "password" in body:
            secret = read_secret(body.get("password"), required=creating)
            if secret is not None:
                fields["password"] = secret
        if creating or "note" in body:
            fields["note"] = read_vault_note(body.get("note"))
    except ValueError as exc:
        raise ApiError(str(exc), 400) from None
    return fields


@router.get("/vault")
def get_vault(request: Request, db: Session = Depends(get_db)):
    user = require_user(request, db)
    return {"entries": list_vault_entries(db, user.id)}


@router.post("/vault")
async def post_vault(request: Request, response: Response, db: Session = Depends(get_db)):
    user = require_user(request, db)
    body = await json_object(request)
    fields = _vault_fields(body, creating=True)
    created = create_vault_entry(
        db,
        user.id,
        str(fields["name"]),
        str(fields["account"]),
        str(fields["password"]),
        str(fields["note"]),
    )
    response.status_code = 201
    return {"entry": created}


@router.patch("/vault/{entry_id}")
async def patch_vault(entry_id: str, request: Request, db: Session = Depends(get_db)):
    user = require_user(request, db)
    if not _valid_id(entry_id):
        raise ApiError("找不到这条记录", 404)
    body = await json_object(request)
    fields = _vault_fields(body, creating=False)
    if not fields:
        raise ApiError("没有要修改的内容", 400)
    updated = update_vault_entry(db, user.id, entry_id, fields)
    if updated is None:
        raise ApiError("找不到这条记录", 404)
    return {"entry": updated}


@router.delete("/vault/{entry_id}")
def remove_vault(entry_id: str, request: Request, db: Session = Depends(get_db)):
    user = require_user(request, db)
    if not _valid_id(entry_id):
        raise ApiError("找不到这条记录", 404)
    if not delete_vault_entry(db, user.id, entry_id):
        raise ApiError("找不到这条记录", 404)
    return {"ok": True}


@router.get("/notes")
def get_notes(request: Request, db: Session = Depends(get_db)):
    user = require_user(request, db)
    return {"notes": list_notes(db, user.id)}


@router.post("/notes")
async def post_note(request: Request, response: Response, db: Session = Depends(get_db)):
    user = require_user(request, db)
    body = await json_object(request)
    try:
        note = create_note(
            db,
            user.id,
            read_title(body.get("title")),
            _note_text(body.get("body")),
            _note_images(body.get("images"), allow_ids=False),
        )
    except ValueError as exc:
        raise ApiError(str(exc), 400) from None
    response.status_code = 201
    return {"note": note}


@router.get("/notes/{note_id}/images/{image_id}")
def get_note_image(note_id: str, image_id: str, request: Request, db: Session = Depends(get_db)):
    user = require_user(request, db)
    if not _valid_id(note_id) or not _valid_id(image_id):
        raise ApiError("找不到这张图片", 404)
    loaded = load_image(db, user.id, note_id, image_id)
    if loaded is None:
        raise ApiError("找不到这张图片", 404)
    mime, data = loaded
    return Response(content=data, media_type=mime)


@router.patch("/notes/{note_id}")
async def patch_note(note_id: str, request: Request, db: Session = Depends(get_db)):
    user = require_user(request, db)
    if not _valid_id(note_id):
        raise ApiError("找不到这条随记", 404)
    body = await json_object(request)
    fields: dict[str, object] = {}
    if "title" in body:
        fields["title"] = read_title(body.get("title"))
    if "body" in body:
        fields["body"] = _note_text(body.get("body"))
    if "images" in body:
        fields["images"] = _note_images(body.get("images"), allow_ids=True)
    if not fields:
        raise ApiError("没有要修改的内容", 400)
    try:
        note = update_note(db, user.id, note_id, fields)
    except ValueError as exc:
        raise ApiError(str(exc), 400) from None
    if note is None:
        raise ApiError("找不到这条随记", 404)
    return {"note": note}


@router.delete("/notes/{note_id}")
def remove_note(note_id: str, request: Request, db: Session = Depends(get_db)):
    user = require_user(request, db)
    if not _valid_id(note_id):
        raise ApiError("找不到这条随记", 404)
    if not delete_note(db, user.id, note_id):
        raise ApiError("找不到这条随记", 404)
    return {"ok": True}


@router.get("/memos")
def get_memos(request: Request, db: Session = Depends(get_db)):
    user = require_user(request, db)
    return {"memos": list_memos(db, user.id)}


@router.post("/memos")
async def post_memo(request: Request, response: Response, db: Session = Depends(get_db)):
    user = require_user(request, db)
    body = await json_object(request)
    title = read_title(body.get("title"))
    if not title:
        raise ApiError("请填写标题", 400)
    memo = create_memo(db, user.id, title, _memo_body(body.get("body")))
    response.status_code = 201
    return {"memo": memo}


@router.patch("/memos/{memo_id}")
async def patch_memo(memo_id: str, request: Request, db: Session = Depends(get_db)):
    user = require_user(request, db)
    if not _valid_id(memo_id):
        raise ApiError("找不到这条备忘录", 404)
    body = await json_object(request)
    fields: dict[str, object] = {}
    if "title" in body:
        title = read_title(body.get("title"))
        if not title:
            raise ApiError("请填写标题", 400)
        fields["title"] = title
    if "body" in body:
        fields["body"] = _memo_body(body.get("body"))
    if "title" not in fields and "body" not in fields:
        raise ApiError("没有要修改的内容", 400)
    memo = update_memo(db, user.id, memo_id, fields)
    if memo is None:
        raise ApiError("找不到这条备忘录", 404)
    return {"memo": memo}


@router.delete("/memos/{memo_id}")
def remove_memo(memo_id: str, request: Request, db: Session = Depends(get_db)):
    user = require_user(request, db)
    if not _valid_id(memo_id):
        raise ApiError("找不到这条备忘录", 404)
    if not delete_memo(db, user.id, memo_id):
        raise ApiError("找不到这条备忘录", 404)
    return {"ok": True}


_GUIDE_KINDS = {"guide", "plan"}


def _guide_kind(value: object) -> str:
    if not isinstance(value, str) or value not in _GUIDE_KINDS:
        raise ApiError("请选择攻略或计划", 400)
    return value


def _guide_place(value: object) -> str:
    try:
        return read_place(value)
    except ValueError as exc:
        raise ApiError(str(exc), 400) from None


def _optional_date(value: object):
    try:
        return parse_date(value, required=False)
    except ValueError as exc:
        raise ApiError(str(exc), 400) from None


def _guide_stops(value: object):
    try:
        return read_stops(value)
    except ValueError as exc:
        raise ApiError(str(exc), 400) from None


@router.get("/guides")
def get_guides(request: Request, db: Session = Depends(get_db)):
    user = require_user(request, db)
    return {"guides": list_guides(db, user.id)}


@router.post("/guides")
async def post_guide(request: Request, response: Response, db: Session = Depends(get_db)):
    user = require_user(request, db)
    body = await json_object(request)
    title = read_title(body.get("title"))
    if not title:
        raise ApiError("请填写标题", 400)
    try:
        guide = create_guide(
            db,
            user.id,
            _guide_kind(body.get("kind")),
            title,
            _guide_place(body.get("place")),
            _optional_date(body.get("startDate")),
            _optional_date(body.get("endDate")),
            _memo_body(body.get("body")),
            _guide_stops(body.get("stops")),
        )
    except ValueError as exc:
        raise ApiError(str(exc), 400) from None
    response.status_code = 201
    return {"guide": guide}


@router.patch("/guides/{guide_id}")
async def patch_guide(guide_id: str, request: Request, db: Session = Depends(get_db)):
    user = require_user(request, db)
    if not _valid_id(guide_id):
        raise ApiError("找不到这条笔记", 404)
    body = await json_object(request)
    fields: dict[str, object] = {}
    if "kind" in body:
        fields["kind"] = _guide_kind(body.get("kind"))
    if "title" in body:
        title = read_title(body.get("title"))
        if not title:
            raise ApiError("请填写标题", 400)
        fields["title"] = title
    if "place" in body:
        fields["place"] = _guide_place(body.get("place"))
    if "body" in body:
        fields["body"] = _memo_body(body.get("body"))
    if "startDate" in body:
        fields["startDate"] = _optional_date(body.get("startDate"))
    if "endDate" in body:
        fields["endDate"] = _optional_date(body.get("endDate"))
    if "stops" in body:
        fields["stops"] = _guide_stops(body.get("stops"))
    if not fields:
        raise ApiError("没有要修改的内容", 400)
    try:
        guide = update_guide(db, user.id, guide_id, fields)
    except ValueError as exc:
        raise ApiError(str(exc), 400) from None
    if guide is None:
        raise ApiError("找不到这条笔记", 404)
    return {"guide": guide}


@router.delete("/guides/{guide_id}")
def remove_guide(guide_id: str, request: Request, db: Session = Depends(get_db)):
    user = require_user(request, db)
    if not _valid_id(guide_id):
        raise ApiError("找不到这条笔记", 404)
    if not delete_guide(db, user.id, guide_id):
        raise ApiError("找不到这条笔记", 404)
    return {"ok": True}


def _ledger_input(body: dict[str, object]):
    try:
        kind = read_kind(body.get("kind"))
        amount = read_cents(body.get("amount"))
        day = parse_date(body.get("date"), required=True)
        category = read_category(body.get("category"))
        note = read_note(body.get("note"))
    except ValueError as exc:
        raise ApiError(str(exc), 400) from None
    if day is None:
        raise ApiError("请选择日期", 400)
    return kind, amount, day, category, note


def _ledger_month(month: Optional[str]) -> Optional[str]:
    try:
        parse_month(month)
    except ValueError as exc:
        raise ApiError(str(exc), 400) from None
    return month or None


@router.get("/ledger")
def get_ledger(request: Request, month: Optional[str] = Query(default=None), db: Session = Depends(get_db)):
    user = require_user(request, db)
    chosen = _ledger_month(month)
    return {"entries": list_entries(db, user.id, chosen), "categories": list_categories(db, user.id)}


@router.get("/ledger/export")
def export_ledger(request: Request, month: Optional[str] = Query(default=None), db: Session = Depends(get_db)):
    user = require_user(request, db)
    chosen = _ledger_month(month)
    payload = export_csv(list_entries(db, user.id, chosen))
    filename = "账单.csv" if not chosen else f"账单-{chosen}.csv"
    return Response(
        content=payload,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f"attachment; filename*=UTF-8''{quote(filename)}"},
    )


@router.post("/ledger/import")
async def import_ledger(request: Request, file: UploadFile = File(...), db: Session = Depends(get_db)):
    user = require_user(request, db)
    raw = await file.read()
    if len(raw) > 1_000_000:
        raise ApiError("文件不能超过 1MB", 400)
    try:
        result = import_csv(db, user.id, raw)
    except ValueError as exc:
        raise ApiError(str(exc), 400) from None
    return result


@router.get("/ledger/budgets")
def get_budgets(request: Request, db: Session = Depends(get_db)):
    user = require_user(request, db)
    return {"budgets": list_budgets(db, user.id)}


@router.put("/ledger/budgets")
async def put_budget(request: Request, db: Session = Depends(get_db)):
    user = require_user(request, db)
    body = await json_object(request)
    try:
        category = read_category(body.get("category"))
        amount = read_cents(body.get("amount"))
    except ValueError as exc:
        raise ApiError(str(exc), 400) from None
    return {"budget": save_budget(db, user.id, category, amount)}


@router.delete("/ledger/budgets/{budget_id}")
def remove_budget(budget_id: str, request: Request, db: Session = Depends(get_db)):
    user = require_user(request, db)
    if not _valid_id(budget_id):
        raise ApiError("找不到这个预算", 404)
    if not delete_budget(db, user.id, budget_id):
        raise ApiError("找不到这个预算", 404)
    return {"ok": True}


@router.post("/ledger")
async def post_ledger(request: Request, response: Response, db: Session = Depends(get_db)):
    user = require_user(request, db)
    body = await json_object(request)
    kind, amount, day, category, note = _ledger_input(body)
    created = create_entry(db, user.id, kind, amount, day, category, note)
    response.status_code = 201
    return {"entry": created}


@router.patch("/ledger/{entry_id}")
async def patch_ledger(entry_id: str, request: Request, db: Session = Depends(get_db)):
    user = require_user(request, db)
    if not _valid_id(entry_id):
        raise ApiError("找不到这笔账", 404)
    body = await json_object(request)
    kind, amount, day, category, note = _ledger_input(body)
    updated = update_entry(db, user.id, entry_id, kind, amount, day, category, note)
    if updated is None:
        raise ApiError("找不到这笔账", 404)
    return {"entry": updated}


@router.delete("/ledger/{entry_id}")
def remove_ledger(entry_id: str, request: Request, db: Session = Depends(get_db)):
    user = require_user(request, db)
    if not _valid_id(entry_id):
        raise ApiError("找不到这笔账", 404)
    if not delete_entry(db, user.id, entry_id):
        raise ApiError("找不到这笔账", 404)
    return {"ok": True}


def _diary_input(body: dict[str, object]):
    try:
        mood = read_mood(body.get("mood"))
        day = parse_date(body.get("date"), required=True)
        text = read_diary(body.get("body"))
    except ValueError as exc:
        raise ApiError(str(exc), 400) from None
    if day is None:
        raise ApiError("请选择日期", 400)
    return mood, day, text


@router.get("/diaries")
def get_diaries(request: Request, db: Session = Depends(get_db)):
    user = require_user(request, db)
    return {"diaries": list_diaries(db, user.id)}


@router.post("/diaries")
async def post_diary(request: Request, response: Response, db: Session = Depends(get_db)):
    user = require_user(request, db)
    body = await json_object(request)
    mood, day, text = _diary_input(body)
    created = create_diary(db, user.id, mood, day, text)
    response.status_code = 201
    return {"diary": created}


@router.patch("/diaries/{diary_id}")
async def patch_diary(diary_id: str, request: Request, db: Session = Depends(get_db)):
    user = require_user(request, db)
    if not _valid_id(diary_id):
        raise ApiError("找不到这篇日记", 404)
    body = await json_object(request)
    mood, day, text = _diary_input(body)
    updated = update_diary(db, user.id, diary_id, mood, day, text)
    if updated is None:
        raise ApiError("找不到这篇日记", 404)
    return {"diary": updated}


@router.delete("/diaries/{diary_id}")
def remove_diary(diary_id: str, request: Request, db: Session = Depends(get_db)):
    user = require_user(request, db)
    if not _valid_id(diary_id):
        raise ApiError("找不到这篇日记", 404)
    if not delete_diary(db, user.id, diary_id):
        raise ApiError("找不到这篇日记", 404)
    return {"ok": True}
