import { afterEach, beforeEach, describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type Database from "better-sqlite3";
import { createSession } from "@/lib/auth";
import { createDb, LEGACY_USER_ID, resetDbForTests } from "@/lib/db";
import {
  clearQuestionCachesForTests,
  getUsableQuestionIdsSet,
  loadTopicsMap,
} from "@/lib/questions";
import { computeStreaksFromActiveDates, getStreakSummary } from "@/lib/streak";
import { submitAnswer } from "@/lib/answers";
import { POST as toggleBookmark } from "@/app/api/bookmarks/route";
import { GET as getQuestionsRoute } from "@/app/api/questions/route";

const VALID_TOPICS = new Set([
  "policy_basics",
  "underwriting",
  "claims",
  "regulations",
  "riders_and_products",
  "other",
]);

describe("Additional Features 1-3: Topics, Streaks, and Bookmarks", () => {
  let tmpDir: string;
  let dbPath: string;
  let db: Database.Database;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "insureques-f13-"));
    dbPath = path.join(tmpDir, "test.db");
    process.env.SQLITE_DB_PATH = dbPath;
    resetDbForTests();
    clearQuestionCachesForTests();
    db = createDb(dbPath);
  });

  afterEach(() => {
    db.close();
    resetDbForTests();
    delete process.env.SQLITE_DB_PATH;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("topics.json covers all 278 usable questions with valid topic names", () => {
    const topics = loadTopicsMap();
    const usableIds = getUsableQuestionIdsSet();
    expect(usableIds.size).toBe(278);

    for (const qid of usableIds) {
      const entry = topics[qid];
      expect(entry, `Missing topic entry for ${qid}`).toBeDefined();
      expect(VALID_TOPICS.has(entry.topic)).toBe(true);
      expect(typeof entry.unsure).toBe("boolean");
    }
  });

  it("computes streak across midnight and resets current streak on missed day while keeping longest", () => {
    // 3 consecutive days ending yesterday -> currentStreak = 3, longestStreak = 3
    const acrossMidnight = computeStreaksFromActiveDates(
      ["2026-12-13", "2026-12-14", "2026-12-15"],
      "2026-12-16"
    );
    expect(acrossMidnight).toEqual({ currentStreak: 3, longestStreak: 3 });

    // Answering today extends currentStreak to 4
    const answeredToday = computeStreaksFromActiveDates(
      ["2026-12-13", "2026-12-14", "2026-12-15", "2026-12-16"],
      "2026-12-16"
    );
    expect(answeredToday).toEqual({ currentStreak: 4, longestStreak: 4 });

    // Missed 2026-12-16 -> on 2026-12-17 currentStreak resets to 0, longestStreak stays 3
    const missedDay = computeStreaksFromActiveDates(
      ["2026-12-13", "2026-12-14", "2026-12-15"],
      "2026-12-17"
    );
    expect(missedDay).toEqual({ currentStreak: 0, longestStreak: 3 });

    // Restarting on 2026-12-17 gives currentStreak = 1, longestStreak = 3
    const restarted = computeStreaksFromActiveDates(
      ["2026-12-13", "2026-12-14", "2026-12-15", "2026-12-17"],
      "2026-12-17"
    );
    expect(restarted).toEqual({ currentStreak: 1, longestStreak: 3 });

    // DB integration check across local dates
    submitAnswer(db, {
      questionId: "Q001",
      selectedOption: "b",
      confidence: "sure",
      localDate: "2026-12-15",
    });
    submitAnswer(db, {
      questionId: "Q002",
      selectedOption: "b",
      confidence: "sure",
      localDate: "2026-12-16",
    });
    const summary = getStreakSummary(db, "2026-12-16");
    expect(summary.todayCount).toBe(1);
    expect(summary.currentStreak).toBe(2);
    expect(summary.longestStreak).toBe(2);
  });

  it("toggles bookmarks and filters saved questions in practice pool", async () => {
    const { rawToken } = createSession(db, LEGACY_USER_ID);
    const cookieHeader = `iq_session=${rawToken}`;

    const r1 = await toggleBookmark(
      new Request("http://localhost:3000/api/bookmarks", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: cookieHeader,
        },
        body: JSON.stringify({ questionId: "Q010" }),
      })
    );
    expect((await r1.json()).bookmarked).toBe(true);

    const savedRes = await getQuestionsRoute(
      new Request("http://localhost:3000/api/questions?saved=1", {
        headers: { Cookie: cookieHeader },
      })
    );
    const savedJson = await savedRes.json();
    expect(savedJson.total).toBe(1);
    expect(savedJson.questions[0].id).toBe("Q010");
  });
});

