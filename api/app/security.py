import os
import secrets
from typing import Optional

from fastapi import Request, Response
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.errors import ApiError
from app.models import User
from app.passwords import hash_password, verify_password
from app.session import SESSION_COOKIE, MAX_AGE_SECONDS, decrypt_session, encrypt_session
from app.todos import new_id, utcnow
from app.validators import normalize_email, read_password, validate_credentials

_RECOVERY_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"


def set_session_cookie(response: Response, user_id: str) -> None:
    response.set_cookie(
        key=SESSION_COOKIE,
        value=encrypt_session(user_id),
        max_age=MAX_AGE_SECONDS,
        httponly=True,
        secure=os.environ.get("COOKIE_SECURE") == "true",
        samesite="lax",
        path="/",
    )


def clear_session_cookie(response: Response) -> None:
    response.delete_cookie(
        SESSION_COOKIE,
        path="/",
        httponly=True,
        secure=os.environ.get("COOKIE_SECURE") == "true",
        samesite="lax",
    )


def session_token(request: Request) -> Optional[str]:
    header = request.headers.get("authorization") or ""
    if header.lower().startswith("bearer "):
        token = header[7:].strip()
        if token:
            return token
    cookie = request.cookies.get(SESSION_COOKIE)
    return cookie or None


def current_user(request: Request, db: Session) -> Optional[User]:
    payload = decrypt_session(session_token(request))
    if not payload:
        return None
    return db.get(User, str(payload["userId"]))


def require_user(request: Request, db: Session) -> User:
    user = current_user(request, db)
    if user is None:
        raise ApiError("请先登录", 401)
    return user


async def json_object(request: Request) -> dict[str, object]:
    try:
        value = await request.json()
    except Exception:
        raise ApiError("请求格式不正确", 400) from None
    if not isinstance(value, dict):
        raise ApiError("请求格式不正确", 400)
    return value


def session_payload(db: Session, user: Optional[User]) -> dict:
    if user is not None:
        return {
            "email": user.email,
            "hasAccount": True,
            "wechatBound": bool(user.wechatOpenId),
        }
    has_account = db.scalar(select(func.count()).select_from(User)) or 0
    return {"email": None, "hasAccount": has_account > 0, "wechatBound": False}


def new_recovery_code() -> str:
    raw = "".join(secrets.choice(_RECOVERY_ALPHABET) for _ in range(16))
    return "-".join(raw[index : index + 4] for index in range(0, 16, 4))


def normalize_recovery_code(value: object) -> str:
    if not isinstance(value, str):
        return ""
    return "".join(char for char in value.upper() if char.isalnum())


def setup_account(db: Session, email: str, password: str, confirm: str) -> tuple[User, str]:
    invalid = validate_credentials(email, password)
    if invalid:
        raise ApiError(invalid, 400)
    if password != confirm:
        raise ApiError("两次密码不一致", 400)
    now = utcnow()
    code = new_recovery_code()
    user = User(
        id=new_id(),
        email=email,
        passwordHash=hash_password(password),
        recoveryHash=hash_password(normalize_recovery_code(code)),
        createdAt=now,
        updatedAt=now,
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise ApiError("这个邮箱已经有账号了", 409) from None
    return user, code


def login_account(db: Session, email: str, password: str) -> User:
    invalid = validate_credentials(email, password)
    if invalid:
        raise ApiError(invalid, 400)
    user = db.scalar(select(User).where(User.email == email))
    if user is None or not verify_password(password, user.passwordHash):
        raise ApiError("邮箱或密码不正确", 401)
    return user


def change_email(db: Session, user: User, email: str, password: str) -> User:
    if not verify_password(password, user.passwordHash):
        raise ApiError("密码不正确", 401)
    invalid = validate_credentials(email, password)
    if invalid:
        raise ApiError(invalid, 400)
    if email == user.email:
        raise ApiError("没有要修改的内容", 400)
    user.email = email
    user.updatedAt = utcnow()
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise ApiError("这个邮箱已经有账号了", 409) from None
    return user


def change_password(db: Session, user: User, current: str, password: str, confirm: str) -> None:
    if not verify_password(current, user.passwordHash):
        raise ApiError("当前密码不正确", 401)
    invalid = validate_credentials(user.email, password)
    if invalid:
        raise ApiError(invalid, 400)
    if password != confirm:
        raise ApiError("两次密码不一致", 400)
    if password == current:
        raise ApiError("新密码不能和当前密码一样", 400)
    user.passwordHash = hash_password(password)
    user.updatedAt = utcnow()
    db.commit()


def replace_recovery_code(db: Session, user: User, password: str) -> str:
    if not verify_password(password, user.passwordHash):
        raise ApiError("密码不正确", 401)
    code = new_recovery_code()
    user.recoveryHash = hash_password(normalize_recovery_code(code))
    user.updatedAt = utcnow()
    db.commit()
    return code


def recover_account(db: Session, email: str, code: str, password: str, confirm: str) -> tuple[User, str]:
    invalid = validate_credentials(email, password)
    if invalid:
        raise ApiError(invalid, 400)
    if password != confirm:
        raise ApiError("两次密码不一致", 400)
    user = db.scalar(select(User).where(User.email == email))
    normalized = normalize_recovery_code(code)
    if (
        user is None
        or not user.recoveryHash
        or not normalized
        or not verify_password(normalized, user.recoveryHash)
    ):
        raise ApiError("邮箱或恢复码不正确", 401)
    next_code = new_recovery_code()
    user.passwordHash = hash_password(password)
    user.recoveryHash = hash_password(normalize_recovery_code(next_code))
    user.updatedAt = utcnow()
    db.commit()
    return user, next_code
