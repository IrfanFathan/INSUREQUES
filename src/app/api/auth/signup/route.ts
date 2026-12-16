import crypto from "node:crypto";
import { NextResponse } from "next/server";
import {
  createSession,
  hashPassword,
  isValidEmail,
  isValidPassword,
  normalizeEmail,
  setSessionCookie,
} from "@/lib/auth";
import { getDb } from "@/lib/db";

const GENERIC_SIGNUP_INPUT_ERROR =
  "Please enter a valid email address and a password of at least 8 characters.";
const GENERIC_SIGNUP_CONFLICT_ERROR =
  "Unable to create account with those details.";

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const body = await request.json();
    const email = normalizeEmail(body?.email);
    const password = String(body?.password ?? "");
    const rawDisplayName = String(
      body?.displayName ?? body?.display_name ?? ""
    ).trim();

    if (!isValidEmail(email) || !isValidPassword(password)) {
      return NextResponse.json(
        { error: GENERIC_SIGNUP_INPUT_ERROR },
        { status: 400 }
      );
    }

    const displayName =
      (rawDisplayName || email.split("@")[0] || "Learner").slice(0, 80);

    const db = getDb();
    const existing = db
      .prepare(`SELECT id FROM users WHERE email = ?`)
      .get(email) as { id: string } | undefined;

    if (existing) {
      return NextResponse.json(
        { error: GENERIC_SIGNUP_CONFLICT_ERROR },
        { status: 409 }
      );
    }

    const userId = `usr_${crypto.randomUUID()}`;
    const passwordHash = await hashPassword(password);
    const nowIso = new Date().toISOString();

    const createTx = db.transaction(() => {
      db.prepare(
        `INSERT INTO users
          (id, email, display_name, password_hash, created_at, last_login_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).run(userId, email, displayName, passwordHash, nowIso, nowIso);

      db.prepare(
        `INSERT OR IGNORE INTO user_settings (user_id, key, value) VALUES (?, 'daily_goal', '10')`
      ).run(userId);
    });

    createTx();

    const userAgent = request.headers.get("user-agent");
    const { rawToken } = createSession(db, userId, userAgent);

    const response = NextResponse.json(
      {
        user: {
          id: userId,
          email,
          displayName,
        },
      },
      { status: 201 }
    );
    setSessionCookie(response, rawToken);
    return response;
  } catch {
    return NextResponse.json(
      { error: GENERIC_SIGNUP_INPUT_ERROR },
      { status: 400 }
    );
  }
}

