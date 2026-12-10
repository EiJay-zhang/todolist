import os
import subprocess

from app.passwords import hash_password, verify_password
from app.session import decrypt_session, encrypt_session


def test_password_roundtrip():
    stored = hash_password("correct-horse")
    assert verify_password("correct-horse", stored)
    assert not verify_password("wrong-horse", stored)
    assert not verify_password("correct-horse", "plain")


def test_password_matches_node_scrypt():
    script = r"""
const { scryptSync, randomBytes } = require("node:crypto");
const salt = randomBytes(16).toString("base64url");
const hash = scryptSync("p@ssw0rd-long", salt, 32).toString("base64url");
process.stdout.write(`scrypt$${salt}$${hash}`);
"""
    stored = subprocess.check_output(["node", "-e", script], text=True)
    assert verify_password("p@ssw0rd-long", stored)
    assert not verify_password("other-password", stored)


def test_session_roundtrip_and_expiry(monkeypatch):
    monkeypatch.setenv("AUTH_SECRET", "s" * 40)
    token = encrypt_session("user123")
    payload = decrypt_session(token)
    assert payload is not None
    assert payload["userId"] == "user123"
    assert decrypt_session(encrypt_session("user123", exp_ms=1)) is None
    assert decrypt_session("not-a-token") is None
    assert decrypt_session(None) is None


def test_session_matches_node_aes_gcm(monkeypatch):
    secret = "n" * 40
    monkeypatch.setenv("AUTH_SECRET", secret)
    script = r"""
const crypto = require("node:crypto");
const secret = process.env.AUTH_SECRET;
const key = crypto.createHash("sha256").update(secret).digest();
const iv = crypto.randomBytes(12);
const exp = Date.now() + 60_000;
const payload = JSON.stringify({ userId: "user123", exp });
const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
const body = Buffer.concat([cipher.update(payload, "utf8"), cipher.final()]);
const packed = Buffer.concat([iv, body, cipher.getAuthTag()]);
process.stdout.write(packed.toString("base64url"));
"""
    token = subprocess.check_output(["node", "-e", script], text=True, env={**os.environ, "AUTH_SECRET": secret})
    payload = decrypt_session(token)
    assert payload is not None
    assert payload["userId"] == "user123"

    python_token = encrypt_session("abc")
    decode = r"""
const crypto = require("node:crypto");
const secret = process.env.AUTH_SECRET;
const token = process.argv[1];
const key = crypto.createHash("sha256").update(secret).digest();
const packed = Buffer.from(token, "base64url");
const iv = packed.subarray(0, 12);
const tag = packed.subarray(packed.length - 16);
const data = packed.subarray(12, packed.length - 16);
const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
decipher.setAuthTag(tag);
const plain = Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
process.stdout.write(plain);
"""
    plain = subprocess.check_output(
        ["node", "-e", decode, python_token],
        text=True,
        env={**os.environ, "AUTH_SECRET": secret},
    )
    assert '"userId":"abc"' in plain
