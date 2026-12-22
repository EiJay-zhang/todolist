import json
import os
import urllib.error
import urllib.parse
import urllib.request
from typing import Optional

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.errors import ApiError
from app.models import User
from app.security import login_account, setup_account
from app.todos import utcnow
from app.validators import normalize_email, read_password


def read_code(value: object) -> str:
    if not isinstance(value, str):
        raise ApiError("微信登录失败", 400)
    code = value.strip()
    if not code or len(code) > 128:
        raise ApiError("微信登录失败", 400)
    return code


def exchange_code(code: str) -> str:
    app_id = os.environ.get("WECHAT_APP_ID", "").strip()
    secret = os.environ.get("WECHAT_APP_SECRET", "").strip()
    if not app_id or not secret:
        raise ApiError("还没有配置微信小程序", 503)
    query = urllib.parse.urlencode(
        {
            "appid": app_id,
            "secret": secret,
            "js_code": code,
            "grant_type": "authorization_code",
        }
    )
    url = f"https://api.weixin.qq.com/sns/jscode2session?{query}"
    try:
        with urllib.request.urlopen(url, timeout=8) as response:
            payload = json.loads(response.read().decode("utf-8"))
    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError, UnicodeDecodeError):
        raise ApiError("微信登录失败", 502) from None
    if not isinstance(payload, dict):
        raise ApiError("微信登录失败", 502)
    openid = payload.get("openid")
    if not isinstance(openid, str) or not openid:
        raise ApiError("微信登录失败", 401)
    return openid


def user_by_openid(db: Session, openid: str) -> Optional[User]:
    return db.scalar(select(User).where(User.wechatOpenId == openid))


def bind_openid(db: Session, user: User, openid: str) -> User:
    taken = user_by_openid(db, openid)
    if taken is not None and taken.id != user.id:
        raise ApiError("这个微信已经绑过别的账号", 409)
    if user.wechatOpenId and user.wechatOpenId != openid:
        raise ApiError("这个账号已经绑过别的微信", 409)
    user.wechatOpenId = openid
    user.updatedAt = utcnow()
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise ApiError("这个微信已经绑过别的账号", 409) from None
    return user


def wechat_login(db: Session, code: str) -> Optional[User]:
    openid = exchange_code(code)
    return user_by_openid(db, openid)


def wechat_bind(db: Session, code: str, email: str, password: str) -> User:
    openid = exchange_code(code)
    user = login_account(db, email, password)
    return bind_openid(db, user, openid)


def wechat_setup(db: Session, code: str, email: str, password: str, confirm: str) -> tuple[User, str]:
    openid = exchange_code(code)
    if user_by_openid(db, openid) is not None:
        raise ApiError("这个微信已经绑过账号", 409)
    user, recovery = setup_account(db, email, password, confirm)
    return bind_openid(db, user, openid), recovery


def wechat_attach(db: Session, user: User, code: str) -> User:
    return bind_openid(db, user, exchange_code(code))


def read_wechat_credentials(body: dict[str, object]) -> tuple[str, str, str]:
    return (
        read_code(body.get("code")),
        normalize_email(body.get("email")),
        read_password(body.get("password")),
    )
