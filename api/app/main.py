import logging
import os
import sys
from contextlib import asynccontextmanager

logging.basicConfig(level=logging.INFO)

from fastapi import FastAPI
from fastapi.responses import JSONResponse
from sqlalchemy.exc import InterfaceError, OperationalError
from starlette.requests import Request

from app.db import load_env
from app.errors import DB_DOWN, ApiError
from app.migrate import apply_migrations
from app.routes import router

log = logging.getLogger("todolist")


def require_secret() -> None:
    secret = os.environ.get("AUTH_SECRET", "")
    if len(secret) < 32:
        print("AUTH_SECRET 至少需要 32 个字符。先在 .env 里设置，再重新启动。", file=sys.stderr)
        raise SystemExit(1)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    load_env()
    require_secret()
    apply_migrations()
    yield


app = FastAPI(title="ToDoList", redirect_slashes=False, lifespan=lifespan)
app.include_router(router, prefix="/api")


@app.middleware("http")
async def no_store(request: Request, call_next):
    response = await call_next(request)
    response.headers["Cache-Control"] = "no-store"
    return response


@app.exception_handler(ApiError)
async def api_error(_request: Request, exc: ApiError):
    return JSONResponse({"error": exc.message}, status_code=exc.status, headers={"Cache-Control": "no-store"})


@app.exception_handler(OperationalError)
@app.exception_handler(InterfaceError)
async def database_error(_request: Request, exc: Exception):
    log.exception("database error: %s", exc)
    return JSONResponse({"error": DB_DOWN}, status_code=503, headers={"Cache-Control": "no-store"})


@app.get("/health")
def health():
    return {"ok": True}
