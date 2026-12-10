import base64
import hashlib
import json
import os
import time
from typing import Optional

from cryptography.hazmat.primitives.ciphers.aead import AESGCM

SESSION_COOKIE = "todolist_session"
MAX_AGE_SECONDS = 60 * 60 * 24 * 14


def _secret() -> bytes:
    secret = os.environ.get("AUTH_SECRET", "")
    if len(secret) < 32:
        raise RuntimeError("AUTH_SECRET must be at least 32 characters")
    return secret.encode("utf-8")


def _key() -> bytes:
    return hashlib.sha256(_secret()).digest()


def _b64url(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64url_decode(value: str) -> bytes:
    pad = "=" * (-len(value) % 4)
    return base64.urlsafe_b64decode(value + pad)


def encrypt_session(user_id: str, exp_ms: Optional[int] = None) -> str:
    expires = int(time.time() * 1000) + MAX_AGE_SECONDS * 1000 if exp_ms is None else exp_ms
    payload = json.dumps({"userId": user_id, "exp": expires}, separators=(",", ":")).encode("utf-8")
    iv = os.urandom(12)
    cipher = AESGCM(_key()).encrypt(iv, payload, None)
    return _b64url(iv + cipher)


def decrypt_session(token: Optional[str]) -> Optional[dict]:
    if not token:
        return None
    try:
        packed = _b64url_decode(token)
        if len(packed) <= 12:
            return None
        iv, data = packed[:12], packed[12:]
        plain = AESGCM(_key()).decrypt(iv, data, None)
        payload = json.loads(plain.decode("utf-8"))
        user_id = payload.get("userId")
        exp = payload.get("exp")
        if not isinstance(user_id, str) or not user_id:
            return None
        if isinstance(exp, bool) or not isinstance(exp, (int, float)):
            return None
        if exp < time.time() * 1000:
            return None
        return {"userId": user_id, "exp": exp}
    except Exception:
        return None
