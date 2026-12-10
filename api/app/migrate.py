import hashlib
import logging
import os
import sys
import time
import uuid
from pathlib import Path
from typing import Optional

from sqlalchemy import text
from sqlalchemy.exc import OperationalError

from app.db import get_engine
from app.models import Base

log = logging.getLogger("todolist.migrate")

_MIGRATIONS_TABLE = """
CREATE TABLE IF NOT EXISTS "_prisma_migrations" (
    "id" VARCHAR(36) NOT NULL,
    "checksum" VARCHAR(64) NOT NULL,
    "finished_at" TIMESTAMPTZ,
    "migration_name" VARCHAR(255) NOT NULL,
    "logs" TEXT,
    "rolled_back_at" TIMESTAMPTZ,
    "started_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
    "applied_steps_count" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "_prisma_migrations_pkey" PRIMARY KEY ("id")
)
"""


def migrations_dir() -> Path:
    override = os.environ.get("MIGRATIONS_DIR")
    if override:
        return Path(override)
    here = Path(__file__).resolve()
    candidates = [
        here.parents[1] / "migrations",
        here.parents[2] / "prisma" / "migrations",
    ]
    for candidate in candidates:
        if candidate.is_dir():
            return candidate
    return candidates[-1]


def split_sql(script: str) -> list[str]:
    statements: list[str] = []
    for chunk in script.split(";"):
        lines = [
            line
            for line in chunk.splitlines()
            if line.strip() and not line.strip().startswith("--")
        ]
        statement = "\n".join(lines).strip()
        if statement:
            statements.append(statement)
    return statements


def _wait_for_database() -> None:
    last_error: Optional[OperationalError] = None
    for attempt in range(15):
        try:
            with get_engine().connect() as conn:
                conn.execute(text("SELECT 1"))
            return
        except OperationalError as exc:
            last_error = exc
            if attempt == 14:
                raise
            time.sleep(1)
    if last_error:
        raise last_error


def apply_migrations() -> None:
    url = os.environ.get("DATABASE_URL", "")
    if not url:
        print("DATABASE_URL 没有设置。", file=sys.stderr)
        raise SystemExit(1)
    if url.startswith("sqlite"):
        Base.metadata.create_all(get_engine())
        return

    _wait_for_database()
    directory = migrations_dir()
    files = sorted(directory.glob("*/migration.sql"))
    if not files:
        raise RuntimeError(f"找不到数据库迁移：{directory}")

    with get_engine().begin() as conn:
        conn.exec_driver_sql(_MIGRATIONS_TABLE)
        rows = conn.execute(
            text(
                """
                SELECT "migration_name" FROM "_prisma_migrations"
                WHERE "finished_at" IS NOT NULL AND "rolled_back_at" IS NULL
                """
            )
        ).all()
        done = {row[0] for row in rows}
        for path in files:
            name = path.parent.name
            if name in done:
                continue
            script = path.read_text(encoding="utf-8")
            statements = split_sql(script)
            for statement in statements:
                conn.exec_driver_sql(statement)
            checksum = hashlib.sha256(script.encode("utf-8")).hexdigest()
            conn.execute(
                text(
                    """
                    INSERT INTO "_prisma_migrations"
                    ("id", "checksum", "finished_at", "migration_name", "applied_steps_count", "started_at")
                    VALUES (:id, :checksum, NOW(), :name, :steps, NOW())
                    """
                ),
                {
                    "id": str(uuid.uuid4()),
                    "checksum": checksum,
                    "name": name,
                    "steps": len(statements),
                },
            )
            log.info("applied migration %s", name)
