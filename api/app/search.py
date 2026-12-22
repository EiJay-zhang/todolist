from sqlalchemy import exists, or_, select
from sqlalchemy.orm import Session

from app.models import Anniversary, Countdown, Diary, Guide, LedgerEntry, Memo, Note, NoteImage, Span, Todo, VaultEntry

_LIMIT = 30


def read_query(value: object) -> str:
    if not isinstance(value, str):
        raise ValueError("请填写要找的内容")
    text = value.strip()
    if not text:
        raise ValueError("请填写要找的内容")
    if len(text) > 40:
        raise ValueError("搜索内容不能超过 40 字")
    return text


def _contains(column, query: str):
    escaped = query.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    return column.ilike(f"%{escaped}%", escape="\\")


def _excerpt(text: str, query: str, limit: int = 80) -> str:
    folded = text.casefold()
    index = folded.find(query.casefold())
    if index < 0:
        snippet = text.strip()
    else:
        start = max(0, index - 16)
        snippet = text.strip()[start : start + limit]
        if start > 0:
            snippet = "…" + snippet
    snippet = " ".join(snippet.split())
    if len(snippet) > limit:
        return snippet[: limit - 1].rstrip() + "…"
    return snippet


def search_account(db: Session, user_id: str, query: str, *, include_vault: bool = True) -> dict[str, object]:
    todos = db.scalars(
        select(Todo).where(Todo.userId == user_id, _contains(Todo.title, query)).limit(_LIMIT)
    ).all()
    memos = db.scalars(
        select(Memo)
        .where(Memo.userId == user_id, or_(_contains(Memo.title, query), _contains(Memo.body, query)))
        .limit(_LIMIT)
    ).all()
    note_match = or_(_contains(Note.title, query), _contains(Note.body, query))
    folded = query.casefold()
    if folded in "随记" or folded in "图片":
        has_image = exists(select(NoteImage.id).where(NoteImage.noteId == Note.id))
        note_match = or_(note_match, (Note.title == "") & (Note.body == "") & has_image)
    notes = db.scalars(select(Note).where(Note.userId == user_id, note_match).limit(_LIMIT)).all()
    diaries = db.scalars(
        select(Diary).where(Diary.userId == user_id, _contains(Diary.body, query)).limit(_LIMIT)
    ).all()
    vault = []
    if include_vault:
        vault = db.scalars(
            select(VaultEntry)
            .where(
                VaultEntry.userId == user_id,
                or_(_contains(VaultEntry.name, query), _contains(VaultEntry.account, query)),
            )
            .limit(_LIMIT)
        ).all()
    guides = db.scalars(
        select(Guide)
        .where(
            Guide.userId == user_id,
            or_(
                _contains(Guide.title, query),
                _contains(Guide.place, query),
                _contains(Guide.body, query),
                _contains(Guide.stops, query),
            ),
        )
        .limit(_LIMIT)
    ).all()
    ledger = db.scalars(
        select(LedgerEntry)
        .where(
            LedgerEntry.userId == user_id,
            or_(_contains(LedgerEntry.category, query), _contains(LedgerEntry.note, query)),
        )
        .limit(_LIMIT)
    ).all()
    anniversaries = db.scalars(
        select(Anniversary).where(Anniversary.userId == user_id, _contains(Anniversary.title, query)).limit(_LIMIT)
    ).all()
    countdowns = db.scalars(
        select(Countdown).where(Countdown.userId == user_id, _contains(Countdown.title, query)).limit(_LIMIT)
    ).all()
    spans = db.scalars(
        select(Span).where(Span.userId == user_id, _contains(Span.title, query)).limit(_LIMIT)
    ).all()
    return {
        "query": query,
        "todos": [{"id": row.id, "title": row.title, "done": row.done} for row in todos],
        "memos": [
            {"id": row.id, "title": row.title, "excerpt": _excerpt(row.body or row.title, query)} for row in memos
        ],
        "notes": [
            {
                "id": row.id,
                "title": row.title or _excerpt(row.body, query) or "随记",
                "excerpt": _excerpt(row.body, query) or ("" if row.title else "图片"),
            }
            for row in notes
        ],
        "diaries": [
            {
                "id": row.id,
                "date": row.day.isoformat(),
                "mood": row.mood,
                "excerpt": _excerpt(row.body, query),
            }
            for row in diaries
        ],
        "guides": [
            {"id": row.id, "title": row.title, "kind": row.kind, "place": row.place} for row in guides
        ],
        "vault": [{"id": row.id, "name": row.name, "account": row.account} for row in vault],
        "ledger": [
            {
                "id": row.id,
                "kind": row.kind,
                "date": row.day.isoformat(),
                "category": row.category,
                "note": _excerpt(row.note, query) if row.note else "",
            }
            for row in ledger
        ],
        "anniversaries": [{"id": row.id, "title": row.title} for row in anniversaries],
        "countdowns": [{"id": row.id, "title": row.title} for row in countdowns],
        "spans": [{"id": row.id, "title": row.title} for row in spans],
    }
