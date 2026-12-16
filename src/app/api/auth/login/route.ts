import { NextResponse } from "next/server";
import {
  clearFailedLogins,
  createSession,
  dummyVerifyPassword,
  isLoginRateLimited,
  isValidEmail,
  normalizeEmail,
  recordFailedLogin,
  setSessionCookie,
  verifyPassword,
} from "@/lib/auth";
import { getDb } from "@/lib/db";

export const GENERIC_LOGIN_ERROR = "Invalid email or password.";
export const RATE_LIMIT_ERROR =
  "Too many failed login attempts. Please wait 15 minutes and try again.";

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const body = await request.json();
    const email = normalizeEmail(body?.email);
    const password = String(body?.password ?? "");

    if (!isValidEmail(email) || password.length === 0) {
      return NextResponse.json({ error: GENERIC_LOGIN_ERROR }, { status: 401 });
    }

    if (isLoginRateLimited(email)) {
      return NextResponse.json(
        { error: RATE_LIMIT_ERROR },
        { status: 429, headers: { "Retry-After": "900" } }
      );
    }

    const db = getDb();
    const user = db
      .prepare(
        `SELECT id, email, display_name, password_hash FROM users WHERE email = ?`
      )
      .get(email) as
      | {
          id: string;
          email: string;
          display_name: string;
          password_hash: string;
        }
      | undefined;

    if (!user) {
      await dummyVerifyPassword(password);
      recordFailedLogin(email);
      return NextResponse.json({ error: GENERIC_LOGIN_ERROR }, { status: 401 });
    }

    const ok = await verifyPassword(password, user.password_hash);
    if (!ok) {
      recordFailedLogin(email);
      return NextResponse.json({ error: GENERIC_LOGIN_ERROR }, { status: 401 });
    }

    clearFailedLogins(email);
    const nowIso = new Date().toISOString();
    db.prepare(`UPDATE users SET last_login_at = ? WHERE id = ?`).run(
      nowIso,
      user.id
    );

    const userAgent = request.headers.get("user-agent");
    const { rawToken } = createSession(db, user.id, userAgent);

    const response = NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        displayName: user.display_name,
      },
    });
    setSessionCookie(response, rawToken);
    return response;
  } catch {
    return NextResponse.json({ error: GENERIC_LOGIN_ERROR }, { status: 401 });
  }
}

