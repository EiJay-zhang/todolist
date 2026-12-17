from datetime import datetime
from typing import Optional

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.cipher import seal, unseal
from app.models import VaultEntry
from app.todos import new_id, utcnow


def read_name(value: object) -> str:
    if not isinstance(value, str):
        raise ValueError("请填写名称")
    text = value.strip()
    if not text:
        raise ValueError("请填写名称")
    if len(text) > 80:
        raise ValueError("名称不能超过 80 字")
    return text


def read_account(value: object) -> str:
    if not isinstance(value, str):
        raise ValueError("请填写账号")
    text = value.strip()
    if not text:
        raise ValueError("请填写账号")
    if len(text) > 200:
        raise ValueError("账号不能超过 200 字")
    return text


def read_secret(value: object, *, required: bool) -> Optional[str]:
    if value is None or value == "":
        if required:
            raise ValueError("请填写密码")
        return None
    if not isinstance(value, str):
        raise ValueError("密码不正确")
    if len(value) > 500:
        raise ValueError("密码不能超过 500 字")
    return value


def read_vault_note(value: object) -> str:
    if value is None:
        return ""
    if not isinstance(value, str):
        raise ValueError("备注不正确")
    text = value.strip()
    if len(text) > 500:
        raise ValueError("备注不能超过 500 字")
    return text


def _timestamp(value: datetime) -> str:
    return value.isoformat(timespec="seconds") + "Z"


def present_entry(row: VaultEntry) -> dict[str, object]:
    try:
        password = unseal(row.secret)
    except ValueError:
        password = ""
    return {
        "id": row.id,
        "name": row.name,
        "account": row.account,
        "password": password,
        "note": row.note,
        "updatedAt": _timestamp(row.updatedAt),
    }


def list_entries(db: Session, user_id: str) -> list[dict[str, object]]:
    rows = db.scalars(
        select(VaultEntry)
        .where(VaultEntry.userId == user_id)
        .order_by(VaultEntry.updatedAt.desc(), VaultEntry.createdAt.desc())
    ).all()
    return [present_entry(row) for row in rows]


def create_entry(db: Session, user_id: str, name: str, account: str, password: str, note: str) -> dict[str, object]:
    now = utcnow()
    row = VaultEntry(
        id=new_id(),
        name=name,
        account=account,
        secret=seal(password),
        note=note,
        createdAt=now,
        updatedAt=now,
        userId=user_id,
    )
    db.add(row)
    db.commit()
    return present_entry(row)


def update_entry(db: Session, user_id: str, entry_id: str, fields: dict) -> Optional[dict]:
    row = db.scalar(select(VaultEntry).where(VaultEntry.id == entry_id, VaultEntry.userId == user_id))
    if row is None:
        return None
    if "name" in fields:
        row.name = str(fields["name"])
    if "account" in fields:
        row.account = str(fields["account"])
    if "password" in fields:
        row.secret = seal(str(fields["password"]))
    if "note" in fields:
        row.note = str(fields["note"])
    row.updatedAt = utcnow()
    db.commit()
    return present_entry(row)


def delete_entry(db: Session, user_id: str, entry_id: str) -> bool:
    result = db.execute(delete(VaultEntry).where(VaultEntry.id == entry_id, VaultEntry.userId == user_id))
    db.commit()
    return result.rowcount > 0
