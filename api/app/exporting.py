import json

from sqlalchemy.orm import Session

from app.anniversaries import list_anniversaries
from app.countdowns import list_countdowns
from app.dates import today_iso
from app.diaries import list_diaries
from app.guides import list_guides
from app.ledger import list_budgets, list_entries
from app.memos import list_memos
from app.notes import list_notes
from app.spans import list_spans
from app.todos import list_todos, utcnow
from app.vault import list_entries as list_vault_entries


def export_account(db: Session, user_id: str) -> bytes:
    today = today_iso()
    payload = {
        "exportedAt": utcnow().isoformat(timespec="seconds") + "Z",
        "todos": list_todos(db, user_id),
        "memos": list_memos(db, user_id),
        "notes": list_notes(db, user_id, include_data=True),
        "diaries": list_diaries(db, user_id),
        "guides": list_guides(db, user_id),
        "anniversaries": list_anniversaries(db, user_id, today),
        "countdowns": list_countdowns(db, user_id, today),
        "spans": list_spans(db, user_id, today),
        "ledger": list_entries(db, user_id, None),
        "budgets": list_budgets(db, user_id),
        "vault": list_vault_entries(db, user_id),
    }
    return json.dumps(payload, ensure_ascii=False, indent=2).encode("utf-8")
