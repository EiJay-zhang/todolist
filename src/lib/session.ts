import { cookies } from "next/headers";
import { SESSION_COOKIE } from "@/lib/session-cookie";

const MAX_AGE_SECONDS = 60 * 60 * 24 * 14;

type SessionPayload = {
  userId: string;
  exp: number;
};

function allocBytes(length: number): Uint8Array<ArrayBuffer> {
  return new Uint8Array(new ArrayBuffer(length));
}

function copyBytes(source: ArrayLike<number>): Uint8Array<ArrayBuffer> {
  const bytes = allocBytes(source.length);
  for (let i = 0; i < source.length; i += 1) {
    bytes[i] = source[i] ?? 0;
  }
  return bytes;
}

function secretKeyBytes(): Uint8Array<ArrayBuffer> {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("AUTH_SECRET must be at least 32 characters");
  }

  return copyBytes(new TextEncoder().encode(secret));
}

async function aesKey() {
  const digest = await crypto.subtle.digest("SHA-256", secretKeyBytes());
  return crypto.subtle.importKey("raw", digest, "AES-GCM", false, [
    "encrypt",
    "decrypt",
  ]);
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

function base64UrlToBytes(value: string): Uint8Array<ArrayBuffer> {
  const padded = value.replaceAll("-", "+").replaceAll("_", "/");
  const pad = padded.length % 4 === 0 ? "" : "=".repeat(4 - (padded.length % 4));
  const binary = atob(padded + pad);
  const bytes = allocBytes(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function encryptSession(userId: string): Promise<string> {
  const payload: SessionPayload = {
    userId,
    exp: Date.now() + MAX_AGE_SECONDS * 1000,
  };
  const iv = crypto.getRandomValues(allocBytes(12));
  const key = await aesKey();
  const cipher = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      key,
      copyBytes(new TextEncoder().encode(JSON.stringify(payload))),
    ),
  );
  const packed = allocBytes(iv.length + cipher.length);
  packed.set(iv, 0);
  packed.set(cipher, iv.length);
  return bytesToBase64Url(packed);
}

export async function decryptSession(
  token: string | undefined,
): Promise<SessionPayload | null> {
  if (!token) {
    return null;
  }

  try {
    const packed = base64UrlToBytes(token);
    if (packed.length <= 12) {
      return null;
    }

    const key = await aesKey();
    const iv = copyBytes(packed.subarray(0, 12));
    const data = copyBytes(packed.subarray(12));
    const plain = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv },
      key,
      data,
    );
    const payload = JSON.parse(new TextDecoder().decode(plain)) as SessionPayload;
    if (
      typeof payload.userId !== "string" ||
      payload.userId.length === 0 ||
      typeof payload.exp !== "number" ||
      payload.exp < Date.now()
    ) {
      return null;
    }

    return payload;
  } catch {
    return null;
  }
}

export async function createSession(userId: string) {
  const token = await encryptSession(userId);
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  });
}

export async function deleteSession() {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
}

export async function readSession(): Promise<SessionPayload | null> {
  const jar = await cookies();
  return decryptSession(jar.get(SESSION_COOKIE)?.value);
}
