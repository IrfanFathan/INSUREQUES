import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Database from "better-sqlite3";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NextRequest } from "next/server";

import {
  hashPassword,
  hashSessionToken,
  resetLoginRateLimitForTests,
  SESSION_COOKIE_NAME,
  verifyPassword,
} from "@/lib/auth";
import {
  createDb,
  initializeSchema,
  LEGACY_USER_ID,
  resetDbForTests,
} from "@/lib/db";
import { clearQuestionCachesForTests, loadRawQuestions } from "@/lib/questions";
import { middleware } from "@/middleware";
import { POST as signupRoute } from "@/app/api/auth/signup/route";
import { POST as loginRoute } from "@/app/api/auth/login/route";
import { POST as logoutRoute } from "@/app/api/auth/logout/route";
import { GET as meRoute } from "@/app/api/auth/me/route";
import { GET as getProgressRoute } from "@/app/api/progress/route";
import {
  GET as getBackupRoute,
  POST as postBackupRoute,
} from "@/app/api/progress/backup/route";
import {
  GET as getBookmarksRoute,
  POST as postBookmarkRoute,
} from "@/app/api/bookmarks/route";
import { POST as postExamRoute } from "@/app/api/exams/route";
import { GET as getExamByIdRoute } from "@/app/api/exams/[id]/route";
import { POST as submitExamRoute } from "@/app/api/exams/[id]/submit/route";
import { POST as postAnswerRoute } from "@/app/api/answer/route";
import { POST as postMistakeRoute } from "@/app/api/attempt/mistake/route";
import { GET as getWrongBankRoute } from "@/app/api/wrong-bank/route";
import {
  GET as getSettingsRoute,
  PUT as putSettingsRoute,
} from "@/app/api/settings/route";
import {
  GET as getReportsRoute,
  POST as postReportRoute,
} from "@/app/api/reports/route";
import { GET as getQuestionsRoute } from "@/app/api/questions/route";
import { NavBar } from "@/components/NavBar";

(globalThis as { React?: typeof React }).React = React;

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
    [key: string]: unknown;
  }) => React.createElement("a", { href, ...rest }, children),
}));

function extractRawSessionCookie(res: Response): string {
  const setCookies = res.headers.getSetCookie();
  const iq = setCookies.find((c) => c.startsWith(`${SESSION_COOKIE_NAME}=`));
  if (!iq) {
    throw new Error("Missing iq_session Set-Cookie header");
  }
  const valuePart = iq.split(";")[0];
  return valuePart.slice(`${SESSION_COOKIE_NAME}=`.length);
}

describe("User Accounts: Security checks, isolation, rate limit, and legacy migration", () => {
  let tmpDir: string;
  let dbPath: string;
  let db: Database.Database;
  const prevAdminPassword = process.env.ADMIN_PASSWORD;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "insureques-accounts-"));
    dbPath = path.join(tmpDir, "test.db");
    process.env.SQLITE_DB_PATH = dbPath;
    process.env.ADMIN_PASSWORD = "admin-only-secret-xyz";
    resetDbForTests();
    clearQuestionCachesForTests();
    resetLoginRateLimitForTests();
    db = createDb(dbPath);
  });

  afterEach(() => {
    db.close();
    resetDbForTests();
    resetLoginRateLimitForTests();
    delete process.env.SQLITE_DB_PATH;
    if (prevAdminPassword === undefined) {
      delete process.env.ADMIN_PASSWORD;
    } else {
      process.env.ADMIN_PASSWORD = prevAdminPassword;
    }
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("Security 1: never stores plaintext passwords (users table has only password_hash with scrypt salt)", async () => {
    const plain = "StrongPass#2026";
    const res = await signupRoute(
      new Request("http://localhost:3000/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: "Ananya",
          email: "Ananya@Example.COM",
          password: plain,
        }),
      })
    );
    expect(res.status).toBe(201);

    const cols = db.prepare(`PRAGMA table_info(users)`).all() as {
      name: string;
    }[];
    const colNames = cols.map((c) => c.name);
    expect(colNames).toContain("password_hash");
    expect(colNames).not.toContain("password");
    expect(colNames).not.toContain("plaintext_password");

    const row = db
      .prepare(`SELECT email, password_hash FROM users WHERE email = ?`)
      .get("ananya@example.com") as { email: string; password_hash: string };
    expect(row).toBeDefined();
    expect(row.email).toBe("ananya@example.com");
    expect(row.password_hash).not.toContain(plain);
    expect(row.password_hash).toMatch(/^[0-9a-f]{32}:[0-9a-f]{128}$/);

    // Verify scrypt verification works with timingSafeEqual and distinct salts
    expect(await verifyPassword(plain, row.password_hash)).toBe(true);
    expect(await verifyPassword("WrongPassword1", row.password_hash)).toBe(false);
    const secondHash = await hashPassword(plain);
    expect(secondHash).not.toBe(row.password_hash);
  });

  it("Security 2 & 401 gate: session token from user A cannot read user B's attempts, bookmarks, or exams, and unauthenticated requests return 401", async () => {
    // Unauthenticated checks return 401 across all user-scoped routes
    const unauthChecks = await Promise.all([
      meRoute(new Request("http://localhost:3000/api/auth/me")),
      getProgressRoute(new Request("http://localhost:3000/api/progress")),
      getBackupRoute(new Request("http://localhost:3000/api/progress/backup")),
      postBackupRoute(
        new Request("http://localhost:3000/api/progress/backup", {
          method: "POST",
          body: "{}",
        })
      ),
      getBookmarksRoute(new Request("http://localhost:3000/api/bookmarks")),
      postBookmarkRoute(
        new Request("http://localhost:3000/api/bookmarks", {
          method: "POST",
          body: JSON.stringify({ questionId: "Q001" }),
        })
      ),
      postExamRoute(
        new Request("http://localhost:3000/api/exams", {
          method: "POST",
          body: JSON.stringify({ questionCount: 25 }),
        })
      ),
      getExamByIdRoute(
        new Request("http://localhost:3000/api/exams/exam-1"),
        { params: Promise.resolve({ id: "exam-1" }) }
      ),
      submitExamRoute(
        new Request("http://localhost:3000/api/exams/exam-1/submit", {
          method: "POST",
          body: "{}",
        }),
        { params: Promise.resolve({ id: "exam-1" }) }
      ),
      postAnswerRoute(
        new Request("http://localhost:3000/api/answer", {
          method: "POST",
          body: "{}",
        })
      ),
      postMistakeRoute(
        new Request("http://localhost:3000/api/attempt/mistake", {
          method: "POST",
          body: "{}",
        })
      ),
      getWrongBankRoute(new Request("http://localhost:3000/api/wrong-bank")),
      getSettingsRoute(new Request("http://localhost:3000/api/settings")),
      putSettingsRoute(
        new Request("http://localhost:3000/api/settings", {
          method: "PUT",
          body: JSON.stringify({ dailyGoal: 20 }),
        })
      ),
      postReportRoute(
        new Request("http://localhost:3000/api/reports", {
          method: "POST",
          body: JSON.stringify({ questionId: "Q001", note: "typo" }),
        })
      ),
    ]);
    for (const r of unauthChecks) {
      expect(r.status).toBe(401);
    }

    // Sign up User A and User B
    const resA = await signupRoute(
      new Request("http://localhost:3000/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: "User A",
          email: "usera@example.com",
          password: "password-user-a",
        }),
      })
    );
    const cookieA = `${SESSION_COOKIE_NAME}=${extractRawSessionCookie(resA)}`;

    const resB = await signupRoute(
      new Request("http://localhost:3000/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: "User B",
          email: "userb@example.com",
          password: "password-user-b",
        }),
      })
    );
    const cookieB = `${SESSION_COOKIE_NAME}=${extractRawSessionCookie(resB)}`;

    // User B records an attempt (wrong), bookmarks Q010, creates an exam, and sets goal=25
    const q1 = loadRawQuestions().find((q) => q.id === "Q001")!;
    const wrongOpt = q1.correct_answer === "a" ? "b" : "a";

    const ansB = await postAnswerRoute(
      new Request("http://localhost:3000/api/answer", {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: cookieB },
        body: JSON.stringify({
          questionId: "Q001",
          selectedOption: wrongOpt,
          confidence: "sure",
          localDate: "2026-12-16",
        }),
      })
    );
    expect(ansB.status).toBe(200);

    const bmB = await postBookmarkRoute(
      new Request("http://localhost:3000/api/bookmarks", {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: cookieB },
        body: JSON.stringify({ questionId: "Q010" }),
      })
    );
    expect(bmB.status).toBe(200);

    const examBRes = await postExamRoute(
      new Request("http://localhost:3000/api/exams", {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: cookieB },
        body: JSON.stringify({ questionCount: 25, timeLimitMinutes: 30 }),
      })
    );
    expect(examBRes.status).toBe(200);
    const examB = await examBRes.json();

    await putSettingsRoute(
      new Request("http://localhost:3000/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json", Cookie: cookieB },
        body: JSON.stringify({ dailyGoal: 25 }),
      })
    );

    // User A must NOT see User B's attempts, bookmarks, wrong bank, settings, or exam
    const progA = await (
      await getProgressRoute(
        new Request("http://localhost:3000/api/progress?localDate=2026-12-16", {
          headers: { Cookie: cookieA },
        })
      )
    ).json();
    expect(progA.totalAttempts).toBe(0);
    expect(progA.wrongBankCount).toBe(0);
    expect(progA.bookmarksCount).toBe(0);
    expect(progA.streak.dailyGoal).toBe(10);

    const bmListA = await (
      await getBookmarksRoute(
        new Request("http://localhost:3000/api/bookmarks", {
          headers: { Cookie: cookieA },
        })
      )
    ).json();
    expect(bmListA.bookmarks).toEqual([]);

    const savedQsA = await (
      await getQuestionsRoute(
        new Request("http://localhost:3000/api/questions?saved=1", {
          headers: { Cookie: cookieA },
        })
      )
    ).json();
    expect(savedQsA.total).toBe(0);

    const wbA = await (
      await getWrongBankRoute(
        new Request("http://localhost:3000/api/wrong-bank", {
          headers: { Cookie: cookieA },
        })
      )
    ).json();
    expect(wbA.total).toBe(0);

    const readExamBAsA = await getExamByIdRoute(
      new Request(`http://localhost:3000/api/exams/${examB.exam.id}`, {
        headers: { Cookie: cookieA },
      }),
      { params: Promise.resolve({ id: examB.exam.id }) }
    );
    expect(readExamBAsA.status).toBe(404);

    const submitExamBAsA = await submitExamRoute(
      new Request(`http://localhost:3000/api/exams/${examB.exam.id}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: cookieA },
        body: JSON.stringify({ answers: {}, elapsedSeconds: 10 }),
      }),
      { params: Promise.resolve({ id: examB.exam.id }) }
    );
    expect(submitExamBAsA.status).toBe(400);

    // Admin routes reject learner session cookie
    const adminReportsAsA = await getReportsRoute(
      new Request("http://localhost:3000/api/reports", {
        headers: { Cookie: cookieA },
      })
    );
    expect(adminReportsAsA.status).toBe(401);
  });

  it("Security 3: sets httpOnly and SameSite=Lax on iq_session cookie and stores only SHA-256 hash in DB", async () => {
    const signupRes = await signupRoute(
      new Request("http://localhost:3000/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json", "User-Agent": "Vitest" },
        body: JSON.stringify({
          displayName: "Cookie Check",
          email: "cookie@example.com",
          password: "password-cookie-123",
        }),
      })
    );
    expect(signupRes.status).toBe(201);

    const setCookies = signupRes.headers.getSetCookie();
    const sessionHeader = setCookies.find((c) =>
      c.startsWith(`${SESSION_COOKIE_NAME}=`)
    );
    expect(sessionHeader).toBeDefined();
    expect(sessionHeader!.toLowerCase()).toContain("httponly");
    expect(sessionHeader!.toLowerCase()).toContain("samesite=lax");
    expect(sessionHeader).toContain("Max-Age=2592000");

    const rawToken = extractRawSessionCookie(signupRes);
    const expectedHash = hashSessionToken(rawToken);
    const sessionRow = db
      .prepare(`SELECT id, user_id, user_agent FROM sessions WHERE id = ?`)
      .get(expectedHash) as
      | { id: string; user_id: string; user_agent: string }
      | undefined;

    expect(sessionRow).toBeDefined();
    expect(sessionRow?.id).toBe(expectedHash);
    expect(sessionRow?.id).not.toBe(rawToken);
    expect(sessionRow?.user_agent).toBe("Vitest");
  });

  it("Security 4: login with wrong password and non-existent email returns the same generic message", async () => {
    await signupRoute(
      new Request("http://localhost:3000/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: "Real User",
          email: "real@example.com",
          password: "real-password-123",
        }),
      })
    );

    const wrongPwdRes = await loginRoute(
      new Request("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "real@example.com",
          password: "wrong-password-999",
        }),
      })
    );
    const missingUserRes = await loginRoute(
      new Request("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "nobody@example.com",
          password: "wrong-password-999",
        }),
      })
    );

    expect(wrongPwdRes.status).toBe(401);
    expect(missingUserRes.status).toBe(401);
    const wrongPwdBody = await wrongPwdRes.json();
    const missingUserBody = await missingUserRes.json();
    expect(wrongPwdBody).toEqual(missingUserBody);
    expect(wrongPwdBody.error).toBe("Invalid email or password.");
  });

  it("Security 5: triggers 429 rate limit after 5 failed login attempts per email in 15 minutes", async () => {
    await signupRoute(
      new Request("http://localhost:3000/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: "Rate User",
          email: "ratelimit@example.com",
          password: "correct-password-123",
        }),
      })
    );

    for (let i = 0; i < 5; i++) {
      const failRes = await loginRoute(
        new Request("http://localhost:3000/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: "ratelimit@example.com",
            password: "bad-password-123",
          }),
        })
      );
      expect(failRes.status).toBe(401);
    }

    // 6th attempt (even with correct password) is rate-limited
    const sixthRes = await loginRoute(
      new Request("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "ratelimit@example.com",
          password: "correct-password-123",
        }),
      })
    );
    expect(sixthRes.status).toBe(429);
  });

  it("Security 6: logout deletes session row, clears cookie, and invalidates old session token", async () => {
    await signupRoute(
      new Request("http://localhost:3000/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: "Logout User",
          email: "logout@example.com",
          password: "logout-password-123",
        }),
      })
    );

    const loginRes = await loginRoute(
      new Request("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "logout@example.com",
          password: "logout-password-123",
        }),
      })
    );
    expect(loginRes.status).toBe(200);
    const rawToken = extractRawSessionCookie(loginRes);
    const cookieHeader = `${SESSION_COOKIE_NAME}=${rawToken}`;

    const meBefore = await meRoute(
      new Request("http://localhost:3000/api/auth/me", {
        headers: { Cookie: cookieHeader },
      })
    );
    expect(meBefore.status).toBe(200);

    const logoutRes = await logoutRoute(
      new Request("http://localhost:3000/api/auth/logout", {
        method: "POST",
        headers: { Cookie: cookieHeader },
      })
    );
    expect(logoutRes.status).toBe(200);
    const clearedCookie = logoutRes.headers
      .getSetCookie()
      .find((c) => c.startsWith(`${SESSION_COOKIE_NAME}=`));
    expect(clearedCookie).toContain("Max-Age=0");

    const meAfter = await meRoute(
      new Request("http://localhost:3000/api/auth/me", {
        headers: { Cookie: cookieHeader },
      })
    );
    expect(meAfter.status).toBe(401);

    const progressAfter = await getProgressRoute(
      new Request("http://localhost:3000/api/progress", {
        headers: { Cookie: cookieHeader },
      })
    );
    expect(progressAfter.status).toBe(401);
  });

  it("Pages & Header: redirects logged-out visitors to /login and renders user displayName + 44px Log out button", () => {
    const redirectRes = middleware(
      new NextRequest("http://localhost:3000/practice")
    );
    expect(redirectRes.status).toBe(307);
    expect(redirectRes.headers.get("location")).toContain("/login");

    const loginPublicRes = middleware(
      new NextRequest("http://localhost:3000/login")
    );
    expect(loginPublicRes.status).toBe(200);

    const signupPublicRes = middleware(
      new NextRequest("http://localhost:3000/signup")
    );
    expect(signupPublicRes.status).toBe(200);

    const navHtml = renderToStaticMarkup(
      React.createElement(NavBar, {
        user: {
          id: "usr_1",
          email: "ananya@example.com",
          displayName: "Ananya",
        },
      })
    );
    expect(navHtml).toContain("Ananya");
    expect(navHtml).toContain("Log out");
    expect(navHtml).toContain("min-h-[44px]");
  });

  it("Data migration: migrates pre-accounts SQLite schema rows to 'legacy' user without losing any rows", () => {
    const legacyDbPath = path.join(tmpDir, "legacy-pre-auth.db");
    const legacyDb = new Database(legacyDbPath);

    // Create pre-accounts schema (no users/sessions, no user_id column)
    legacyDb.exec(`
      CREATE TABLE attempts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        question_id TEXT NOT NULL,
        selected_option TEXT NOT NULL,
        is_correct INTEGER NOT NULL,
        confidence TEXT NOT NULL,
        mistake_tag TEXT,
        mode TEXT NOT NULL DEFAULT 'practice',
        exam_id TEXT,
        time_spent_ms INTEGER DEFAULT 0,
        local_date TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE TABLE wrong_bank (
        question_id TEXT PRIMARY KEY,
        consecutive_correct INTEGER NOT NULL DEFAULT 0,
        interval_days INTEGER NOT NULL DEFAULT 1,
        next_review_at TEXT NOT NULL,
        last_wrong_at TEXT NOT NULL,
        last_mistake_tag TEXT,
        last_selected_option TEXT,
        confused_with_option TEXT,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE reports (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        question_id TEXT NOT NULL,
        note TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'open',
        created_at TEXT NOT NULL,
        resolved_at TEXT
      );
      CREATE TABLE bookmarks (
        question_id TEXT PRIMARY KEY,
        created_at TEXT NOT NULL
      );
      CREATE TABLE exams (
        id TEXT PRIMARY KEY,
        question_ids_json TEXT NOT NULL,
        question_count INTEGER NOT NULL,
        time_limit_minutes INTEGER NOT NULL,
        topic_filter TEXT,
        started_at TEXT NOT NULL,
        submitted_at TEXT,
        score INTEGER,
        total INTEGER,
        answers_json TEXT,
        elapsed_seconds INTEGER
      );
      CREATE TABLE user_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
      CREATE TABLE daily_activity (
        local_date TEXT PRIMARY KEY,
        attempts_count INTEGER NOT NULL DEFAULT 0
      );

      INSERT INTO attempts (question_id, selected_option, is_correct, confidence, mode, local_date, created_at)
        VALUES ('Q001', 'a', 0, 'sure', 'practice', '2026-12-16', '2026-12-16T10:00:00Z'),
               ('Q002', 'b', 1, 'sure', 'practice', '2026-12-16', '2026-12-16T10:05:00Z');
      INSERT INTO wrong_bank (question_id, consecutive_correct, interval_days, next_review_at, last_wrong_at, updated_at)
        VALUES ('Q001', 0, 1, '2026-12-17T10:00:00Z', '2026-12-16T10:00:00Z', '2026-12-16T10:00:00Z');
      INSERT INTO bookmarks (question_id, created_at)
        VALUES ('Q005', '2026-12-16T10:00:00Z');
      INSERT INTO reports (question_id, note, status, created_at)
        VALUES ('Q002', 'check option text', 'open', '2026-12-16T10:00:00Z');
      INSERT INTO exams (id, question_ids_json, question_count, time_limit_minutes, topic_filter, started_at)
        VALUES ('exam-legacy1', '["Q001","Q002"]', 2, 30, 'all', '2026-12-16T10:00:00Z');
      INSERT INTO daily_activity (local_date, attempts_count)
        VALUES ('2026-12-16', 2);
      INSERT INTO user_settings (key, value)
        VALUES ('daily_goal', '15');
    `);

    const report = initializeSchema(legacyDb);
    expect(report.migrated).toBe(true);
    expect(report.legacyUserCreated).toBe(true);
    expect(report.counts).toEqual({
      attempts: 2,
      wrong_bank: 1,
      bookmarks: 1,
      reports: 1,
      exams: 1,
      daily_activity: 1,
      user_settings: 1,
    });

    const legacyUser = legacyDb
      .prepare(`SELECT id, email, password_hash FROM users WHERE id = ?`)
      .get(LEGACY_USER_ID) as { id: string; email: string; password_hash: string };
    expect(legacyUser).toBeDefined();
    expect(legacyUser.password_hash).toBe("!disabled!");

    for (const tbl of [
      "attempts",
      "wrong_bank",
      "bookmarks",
      "reports",
      "exams",
      "daily_activity",
      "user_settings",
    ]) {
      const rows = legacyDb
        .prepare(`SELECT user_id FROM ${tbl}`)
        .all() as { user_id: string }[];
      expect(rows.length).toBeGreaterThan(0);
      expect(rows.every((r) => r.user_id === LEGACY_USER_ID)).toBe(true);
    }

    const goalRow = legacyDb
      .prepare(
        `SELECT value FROM user_settings WHERE user_id = ? AND key = 'daily_goal'`
      )
      .get(LEGACY_USER_ID) as { value: string };
    expect(goalRow.value).toBe("15");

    // Verify a second user can insert overlapping question_id / local_date / daily_goal without PK collision
    legacyDb
      .prepare(
        `INSERT INTO users (id, email, display_name, password_hash, created_at)
         VALUES ('usr_2', 'two@example.com', 'User Two', '!disabled!', '2026-12-16T12:00:00Z')`
      )
      .run();
    legacyDb
      .prepare(
        `INSERT INTO bookmarks (user_id, question_id, created_at) VALUES ('usr_2', 'Q005', '2026-12-16T12:00:00Z')`
      )
      .run();
    legacyDb
      .prepare(
        `INSERT INTO user_settings (user_id, key, value) VALUES ('usr_2', 'daily_goal', '20')`
      )
      .run();

    legacyDb.close();
  });
});

