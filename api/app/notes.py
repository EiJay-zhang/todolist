import base64
import binascii
from datetime import datetime
from typing import Optional

from sqlalchemy import delete, select
from sqlalchemy.orm import Session, load_only

from app.models import Note, NoteImage
from app.todos import new_id, utcnow
from app.validators import read_body

_MAX_BYTES = 4 * 1024 * 1024
_MAX_COUNT = 6
_PREFIXES = {
    "image/jpeg": (b"\xff\xd8\xff",),
    "image/png": (b"\x89PNG\r\n\x1a\n",),
    "image/gif": (b"GIF87a", b"GIF89a"),
}


def _timestamp(value: datetime) -> str:
    return value.isoformat(timespec="seconds") + "Z"


def read_note_body(value: object) -> str:
    text = read_body(value)
    if not text:
        raise ValueError("请填写内容")
    return text


def _matches(mime: str, raw: bytes) -> bool:
    if mime == "image/webp":
        return len(raw) >= 12 and raw[:4] == b"RIFF" and raw[8:12] == b"WEBP"
    prefixes = _PREFIXES.get(mime)
    return bool(prefixes) and any(raw.startswith(prefix) for prefix in prefixes)


def decode_image(value: object) -> tuple[str, bytes]:
    if not isinstance(value, str) or not value.startswith("data:"):
        raise ValueError("图片不正确")
    header, separator, payload = value.partition(",")
    if not separator or ";base64" not in header:
        raise ValueError("图片不正确")
    mime = header[5:].split(";", 1)[0].strip().lower()
    if mime == "image/jpg":
        mime = "image/jpeg"
    try:
        raw = base64.b64decode(payload, validate=True)
    except (binascii.Error, ValueError) as exc:
        raise ValueError("图片不正确") from exc
    if len(raw) > _MAX_BYTES:
        raise ValueError("图片不能超过 4MB")
    if not _matches(mime, raw):
        raise ValueError("只能添加 JPG、PNG、GIF 或 WebP")
    return mime, raw


def parse_images(value: object, *, allow_ids: bool) -> list[dict[str, object]]:
    if value is None:
        return []
    if not isinstance(value, list):
        raise ValueError("图片不正确")
    if len(value) > _MAX_COUNT:
        raise ValueError("最多 6 张图片")
    items: list[dict[str, object]] = []
    for item in value:
        if isinstance(item, str):
            mime, data = decode_image(item)
            items.append({"mime": mime, "data": data})
            continue
        if not isinstance(item, dict):
            raise ValueError("图片不正确")
        encoded = item.get("dataUrl", item.get("data"))
        if isinstance(encoded, str) and encoded:
            mime, data = decode_image(encoded)
            items.append({"mime": mime, "data": data})
            continue
        image_id = item.get("id")
        if allow_ids and isinstance(image_id, str) and image_id:
            items.append({"id": image_id})
            continue
        raise ValueError("图片不正确")
    return items


def _data_url(mime: str, data: bytes) -> str:
    return f"data:{mime};base64,{base64.b64encode(bytes(data)).decode('ascii')}"


def _image_payload(row: NoteImage, *, include_data: bool) -> dict[str, object]:
    payload: dict[str, object] = {"id": row.id, "type": row.mime}
    if include_data:
        payload["dataUrl"] = _data_url(row.mime, row.data)
    return payload


def _grouped(db: Session, note_ids: list[str], *, include_data: bool = False) -> dict[str, list[NoteImage]]:
    if not note_ids:
        return {}
    query = select(NoteImage).where(NoteImage.noteId.in_(note_ids)).order_by(NoteImage.position, NoteImage.createdAt)
    if not include_data:
        query = query.options(
            load_only(
                NoteImage.id,
                NoteImage.noteId,
                NoteImage.mime,
                NoteImage.position,
                NoteImage.createdAt,
            )
        )
    rows = db.scalars(query).all()
    grouped: dict[str, list[NoteImage]] = {}
    for row in rows:
        grouped.setdefault(row.noteId, []).append(row)
    return grouped


def present_note(row: Note, images: list[NoteImage], *, include_data: bool = False) -> dict[str, object]:
    return {
        "id": row.id,
        "title": row.title,
        "body": row.body,
        "images": [_image_payload(image, include_data=include_data) for image in images],
        "updatedAt": _timestamp(row.updatedAt),
    }


def list_notes(db: Session, user_id: str, *, include_data: bool = False) -> list[dict[str, object]]:
    rows = db.scalars(
        select(Note).where(Note.userId == user_id).order_by(Note.updatedAt.desc(), Note.createdAt.desc())
    ).all()
    grouped = _grouped(db, [row.id for row in rows], include_data=include_data)
    return [present_note(row, grouped.get(row.id, []), include_data=include_data) for row in rows]


def _store_images(db: Session, note_id: str, images: list[dict[str, object]], now: datetime) -> None:
    for position, image in enumerate(images):
        db.add(
            NoteImage(
                id=new_id(),
                noteId=note_id,
                mime=str(image["mime"]),
                data=bytes(image["data"]),
                position=position,
                createdAt=now,
            )
        )


def create_note(db: Session, user_id: str, title: str, body: str, images: list[dict[str, object]]) -> dict[str, object]:
    if not body and not images:
        raise ValueError("请填写内容")
    now = utcnow()
    row = Note(
        id=new_id(),
        title=title,
        body=body,
        createdAt=now,
        updatedAt=now,
        userId=user_id,
    )
    db.add(row)
    _store_images(db, row.id, images, now)
    db.commit()
    stored = _grouped(db, [row.id]).get(row.id, [])
    return present_note(row, stored)


def _replace_images(db: Session, row: Note, images: list[dict[str, object]], now: datetime) -> None:
    existing = {image.id: image for image in _grouped(db, [row.id]).get(row.id, [])}
    kept: list[NoteImage] = []
    fresh: list[dict[str, object]] = []
    for image in images:
        if "id" in image:
            current = existing.get(str(image["id"]))
            if current is None:
                raise ValueError("找不到这张图片")
            kept.append(current)
        else:
            fresh.append(image)
    remove_ids = [image_id for image_id in existing if image_id not in {image.id for image in kept}]
    if remove_ids:
        db.execute(delete(NoteImage).where(NoteImage.noteId == row.id, NoteImage.id.in_(remove_ids)))
    ordered = kept + fresh
    for position, image in enumerate(ordered):
        if isinstance(image, NoteImage):
            image.position = position
            continue
        db.add(
            NoteImage(
                id=new_id(),
                noteId=row.id,
                mime=str(image["mime"]),
                data=bytes(image["data"]),
                position=position,
                createdAt=now,
            )
        )


def update_note(db: Session, user_id: str, note_id: str, fields: dict) -> Optional[dict]:
    row = db.scalar(select(Note).where(Note.id == note_id, Note.userId == user_id))
    if row is None:
        return None
    if "title" in fields:
        row.title = str(fields["title"])
    if "body" in fields:
        row.body = str(fields["body"])
    now = utcnow()
    if "images" in fields:
        _replace_images(db, row, list(fields["images"]), now)
    row.updatedAt = now
    db.flush()
    images = _grouped(db, [row.id]).get(row.id, [])
    if not row.body and not images:
        raise ValueError("请填写内容")
    db.commit()
    return present_note(row, images)


def delete_note(db: Session, user_id: str, note_id: str) -> bool:
    row = db.scalar(select(Note).where(Note.id == note_id, Note.userId == user_id))
    if row is None:
        return False
    db.execute(delete(NoteImage).where(NoteImage.noteId == note_id))
    db.delete(row)
    db.commit()
    return True


def load_image(db: Session, user_id: str, note_id: str, image_id: str) -> Optional[tuple[str, bytes]]:
    note = db.scalar(select(Note).where(Note.id == note_id, Note.userId == user_id))
    if note is None:
        return None
    image = db.scalar(select(NoteImage).where(NoteImage.id == image_id, NoteImage.noteId == note_id))
    if image is None:
        return None
    return image.mime, bytes(image.data)
