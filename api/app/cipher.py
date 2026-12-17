import base64
import hashlib
import os

from cryptography.hazmat.primitives.ciphers.aead import AESGCM


def _key() -> bytes:
    secret = os.environ.get("AUTH_SECRET", "")
    if len(secret) < 32:
        raise RuntimeError("AUTH_SECRET must be at least 32 characters")
    return hashlib.sha256(secret.encode("utf-8")).digest()


def _b64url(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64url_decode(value: str) -> bytes:
    pad = "=" * (-len(value) % 4)
    return base64.urlsafe_b64decode(value + pad)


def seal(text: str) -> str:
    iv = os.urandom(12)
    token = AESGCM(_key()).encrypt(iv, text.encode("utf-8"), None)
    return _b64url(iv + token)


def unseal(value: str) -> str:
    packed = _b64url_decode(value)
    if len(packed) <= 12:
        raise ValueError("打不开这条密码")
    iv, data = packed[:12], packed[12:]
    try:
        plain = AESGCM(_key()).decrypt(iv, data, None)
    except Exception as exc:
        raise ValueError("打不开这条密码") from exc
    return plain.decode("utf-8")
