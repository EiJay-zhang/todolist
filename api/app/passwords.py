import base64
import secrets

from cryptography.exceptions import InvalidKey
from cryptography.hazmat.primitives.kdf.scrypt import Scrypt

_KEY_LENGTH = 32
_N = 16384
_R = 8
_P = 1


def _b64url(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64url_decode(value: str) -> bytes:
    pad = "=" * (-len(value) % 4)
    return base64.urlsafe_b64decode(value + pad)


def _kdf(salt: str) -> Scrypt:
    return Scrypt(salt=salt.encode("utf-8"), length=_KEY_LENGTH, n=_N, r=_R, p=_P)


def hash_password(password: str) -> str:
    salt = _b64url(secrets.token_bytes(16))
    derived = _kdf(salt).derive(password.encode("utf-8"))
    return f"scrypt${salt}${_b64url(derived)}"


def verify_password(password: str, stored: str) -> bool:
    scheme, salt, encoded = (stored.split("$", 2) + ["", ""])[:3]
    if scheme != "scrypt" or not salt or not encoded:
        return False
    try:
        expected = _b64url_decode(encoded)
        _kdf(salt).verify(password.encode("utf-8"), expected)
    except (InvalidKey, ValueError, TypeError):
        return False
    return True
