import crypto from "node:crypto";
import type Database from "better-sqlite3";
import type { NextResponse } from "next/server";

export const SESSION_COOKIE_NAME = "iq_session";
export const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60; // 30 days
export const SESSION_TTL_MS = SESSION_TTL_SECONDS * 1000;

export const SCRYPT_N = 16384;
export const SCRYPT_R = 8;
export const SCRYPT_P = 1;
export const SCRYPT_KEYLEN = 64;

export const RATE_LIMIT_MAX_FAILED = 5;
export const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes

export interface AuthUser {
  id: string;
  email: string;
  displayName: string;
}

export interface AuthSession {
  sessionId: string;
  user: AuthUser;
  expiresAt: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Precomputed dummy salt:hash for constant-time login failure when user does not exist
const DUMMY_SALT_HEX = "00112233445566778899aabbccddeeff";
const DUMMY_HASH_HEX = "0".repeat(SCRYPT_KEYLEN * 2);

// In-memory rate limit store: lowercased email -> timestamps of recent failed attempts
const failedLoginAttempts = new Map<string, number[]>();

export function resetLoginRateLimitForTests(): void {
  failedLoginAttempts.clear();
}

export function normalizeEmail(raw: unknown): string {
  return String(raw ?? "").trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  return email.length > 0 && email.length <= 254 && EMAIL_REGEX.test(email);
}

export function isValidPassword(password: string): boolean {
  return password.length >= 8 && password.length <= 128;
}

function scryptAsync(
  password: string,
  salt: Buffer
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(
      password,
      salt,
      SCRYPT_KEYLEN,
      { N: SCRYPT_N, r: SCRYPT_R, p: SCRYPT_P },
      (err, derivedKey) => {
        if (err) reject(err);
        else resolve(derivedKey);
      }
    );
  });
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16);
  const derived = await scryptAsync(password, salt);
  return `${salt.toString("hex")}:${derived.toString("hex")}`;
}

export async function verifyPassword(
  password: string,
  storedHash: string
): Promise<boolean> {
  const parts = storedHash.split(":");
  if (parts.length !== 2) {
    // Still burn scrypt time to avoid timing oracle on legacy/disabled accounts
    await scryptAsync(password, Buffer.from(DUMMY_SALT_HEX, "hex"));
    return false;
  }
  const [saltHex, hashHex] = parts;
  if (
    saltHex.length !== 32 ||
    hashHex.length !== SCRYPT_KEYLEN * 2 ||
    !/^[0-9a-f]+$/i.test(saltHex) ||
    !/^[0-9a-f]+$/i.test(hashHex)
  ) {
    await scryptAsync(password, Buffer.from(DUMMY_SALT_HEX, "hex"));
    return false;
  }

  const salt = Buffer.from(saltHex, "hex");
  const expected = Buffer.from(hashHex, "hex");
  const actual = await scryptAsync(password, salt);
  if (actual.length !== expected.length) {
    return false;
  }
  return crypto.timingSafeEqual(actual, expected);
}

export async function dummyVerifyPassword(password: string): Promise<void> {
  await verifyPassword(password, `${DUMMY_SALT_HEX}:${DUMMY_HASH_HEX}`);
}

export function hashSessionToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken, "utf8").digest("hex");
}

export function createSession(
  db: Database.Database,
  userId: string,
  userAgent: string | null = null,
  now: Date = new Date()
): { rawToken: string; sessionId: string; expiresAt: string } {
  const rawToken = crypto.randomBytes(32).toString("hex");
  const sessionId = hashSessionToken(rawToken);
  const createdAt = now.toISOString();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS).toISOString();
  const safeUa = userAgent ? userAgent.slice(0, 512) : null;

  db.prepare(`DELETE FROM sessions WHERE expires_at <= ?`).run(createdAt);
  db.prepare(
    `INSERT INTO sessions (id, user_id, created_at, expires_at, user_agent)
     VALUES (?, ?, ?, ?, ?)`
  ).run(sessionId, userId, createdAt, expiresAt, safeUa);

  return { rawToken, sessionId, expiresAt };
}

export function getSessionByRawToken(
  db: Database.Database,
  rawToken: string | null | undefined,
  now: Date = new Date()
): AuthSession | null {
  if (!rawToken || rawToken.trim().length === 0) {
    return null;
  }
  const sessionId = hashSessionToken(rawToken.trim());
  const row = db
    .prepare(
      `SELECT s.id, s.user_id, s.expires_at, u.email, u.display_name
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.id = ?`
    )
    .get(sessionId) as
    | {
        id: string;
        user_id: string;
        expires_at: string;
        email: string;
        display_name: string;
      }
    | undefined;

  if (!row) {
    return null;
  }

  if (row.expires_at <= now.toISOString()) {
    db.prepare(`DELETE FROM sessions WHERE id = ?`).run(sessionId);
    return null;
  }

  return {
    sessionId: row.id,
    expiresAt: row.expires_at,
    user: {
      id: row.user_id,
      email: row.email,
      displayName: row.display_name,
    },
  };
}

export function deleteSessionByRawToken(
  db: Database.Database,
  rawToken: string | null | undefined
): void {
  if (!rawToken || rawToken.trim().length === 0) return;
  const sessionId = hashSessionToken(rawToken.trim());
  db.prepare(`DELETE FROM sessions WHERE id = ?`).run(sessionId);
}

export function extractSessionTokenFromRequest(request: Request): string | null {
  const cookieHeader = request.headers.get("cookie");
  if (!cookieHeader) return null;

  const parts = cookieHeader.split(";");
  for (const part of parts) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const name = part.slice(0, idx).trim();
    if (name === SESSION_COOKIE_NAME) {
      const value = part.slice(idx + 1).trim();
      try {
        return decodeURIComponent(value);
      } catch {
        return value;
      }
    }
  }
  return null;
}

export function getSessionFromRequest(
  db: Database.Database,
  request: Request
): AuthSession | null {
  const rawToken = extractSessionTokenFromRequest(request);
  return getSessionByRawToken(db, rawToken);
}

export function setSessionCookie(
  response: NextResponse,
  rawToken: string
): void {
  response.cookies.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

function pruneAttempts(email: string, nowMs: number): number[] {
  const cutoff = nowMs - RATE_LIMIT_WINDOW_MS;
  const recent = (failedLoginAttempts.get(email) ?? []).filter(
    (ts) => ts > cutoff
  );
  if (recent.length === 0) {
    failedLoginAttempts.delete(email);
  } else {
    failedLoginAttempts.set(email, recent);
  }
  return recent;
}

export function isLoginRateLimited(
  email: string,
  nowMs: number = Date.now()
): boolean {
  const recent = pruneAttempts(email, nowMs);
  return recent.length >= RATE_LIMIT_MAX_FAILED;
}

export function recordFailedLogin(
  email: string,
  nowMs: number = Date.now()
): number {
  const recent = pruneAttempts(email, nowMs);
  recent.push(nowMs);
  failedLoginAttempts.set(email, recent);
  return recent.length;
}

export function clearFailedLogins(email: string): void {
  failedLoginAttempts.delete(email);
}

