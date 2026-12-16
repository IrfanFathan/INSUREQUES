import { afterEach, beforeEach, describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type Database from "better-sqlite3";
import { createSession } from "@/lib/auth";
import { createDb, LEGACY_USER_ID, resetDbForTests } from "@/lib/db";
import {
  clearQuestionCachesForTests,
  getMergedQuestions,
  getSourceIssues,
  loadRawQuestions,
  toPublicQuestion,
} from "@/lib/questions";
import { computeNextSrsState, SRS_INTERVALS_DAYS } from "@/lib/srs";
import { AnswerValidationError, submitAnswer } from "@/lib/answers";
import { GET as getQuestionsRoute } from "@/app/api/questions/route";
import { GET as getQuestionByIdRoute } from "@/app/api/questions/[id]/route";
import { POST as postAnswerRoute } from "@/app/api/answer/route";

describe("Phase 2 Steps 1-2: Data loader, pools, answer API & SRS", () => {
  let tmpDir: string;
  let dbPath: string;
  let db: Database.Database;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "insureques-test-"));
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

  it("loads 280 raw questions and excludes Q131 and Q276 from usable pool (278)", () => {
    const raw = loadRawQuestions();
    expect(raw).toHaveLength(280);

    const usable = getMergedQuestions(db);
    expect(usable).toHaveLength(278);

    const usableIds = new Set(usable.map((q) => q.id));
    expect(usableIds.has("Q131")).toBe(false);
    expect(usableIds.has("Q276")).toBe(false);

    const issues = getSourceIssues(db);
    expect(issues.map((i) => i.id)).toEqual(["Q131", "Q276"]);
    expect(issues[0].review_reason).toContain("#NAME?");
    expect(issues[1].review_reason.length).toBeGreaterThan(10);
  });

  it("keeps needs_review true for Q002, Q071, Q138, Q166, Q227, Q264, Q266 inside pool", () => {
    const usable = getMergedQuestions(db);
    const byId = new Map(usable.map((q) => [q.id, q]));
    for (const id of ["Q002", "Q071", "Q138", "Q166", "Q227", "Q264", "Q266"]) {
      const q = byId.get(id);
      expect(q, `${id} should be in usable pool`).toBeDefined();
      expect(q?.needs_review, `${id} should have needs_review=true`).toBe(true);
    }
  });

  it("never leaks correct_answer or explanation_ml in question endpoints", async () => {
    const q1 = getMergedQuestions(db)[0];
    const pub = toPublicQuestion(q1);
    expect("correct_answer" in pub).toBe(false);
    expect("explanation_ml" in pub).toBe(false);

    const listRes = await getQuestionsRoute(
      new Request("http://localhost:3000/api/questions?mode=sequential")
    );
    expect(listRes.status).toBe(200);
    const listJson = await listRes.json();
    expect(listJson.total).toBe(278);
    for (const item of listJson.questions) {
      expect(item.id).not.toBe("Q131");
      expect(item.id).not.toBe("Q276");
      expect("correct_answer" in item).toBe(false);
      expect("explanation_ml" in item).toBe(false);
    }

    const singleRes = await getQuestionByIdRoute(
      new Request("http://localhost:3000/api/questions/Q001"),
      { params: Promise.resolve({ id: "Q001" }) }
    );
    expect(singleRes.status).toBe(200);
    const singleJson = await singleRes.json();
    expect("correct_answer" in singleJson.question).toBe(false);
    expect("explanation_ml" in singleJson.question).toBe(false);

    const excludedRes = await getQuestionByIdRoute(
      new Request("http://localhost:3000/api/questions/Q131"),
      { params: Promise.resolve({ id: "Q131" }) }
    );
    expect(excludedRes.status).toBe(404);
  });

  it("checks answers correctly, handles wrong and unknown question IDs", async () => {
    const rawQ1 = loadRawQuestions().find((q) => q.id === "Q001")!;
    const wrongOpt = rawQ1.correct_answer === "a" ? "b" : "a";
    const { rawToken } = createSession(db, LEGACY_USER_ID);
    const cookieHeader = `iq_session=${rawToken}`;

    const okRes = await postAnswerRoute(
      new Request("http://localhost:3000/api/answer", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: cookieHeader,
        },
        body: JSON.stringify({
          questionId: "Q001",
          selectedOption: rawQ1.correct_answer,
          confidence: "sure",
          localDate: "2026-12-16",
        }),
      })
    );
    expect(okRes.status).toBe(200);
    const okJson = await okRes.json();
    expect(okJson.correct).toBe(true);
    expect(okJson.correct_answer).toBe(rawQ1.correct_answer);
    expect(okJson).toHaveProperty("explanation_ml");

    const badRes = await postAnswerRoute(
      new Request("http://localhost:3000/api/answer", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: cookieHeader,
        },
        body: JSON.stringify({
          questionId: "Q001",
          selectedOption: wrongOpt,
          confidence: "sure",
          localDate: "2026-12-16",
        }),
      })
    );
    expect(badRes.status).toBe(200);
    const badJson = await badRes.json();
    expect(badJson.correct).toBe(false);
    expect(badJson.correct_answer).toBe(rawQ1.correct_answer);
    expect(badJson.wrong_bank_status.inBank).toBe(true);
    expect(badJson.wrong_bank_status.intervalDays).toBe(1);

    const unknownRes = await postAnswerRoute(
      new Request("http://localhost:3000/api/answer", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: cookieHeader,
        },
        body: JSON.stringify({
          questionId: "Q999",
          selectedOption: "a",
          confidence: "guessed",
        }),
      })
    );
    expect(unknownRes.status).toBe(404);

    expect(() =>
      submitAnswer(db, {
        questionId: "Q131",
        selectedOption: "a",
        confidence: "unsure",
      })
    ).toThrowError(AnswerValidationError);
  });

  it("computes spaced repetition intervals (1, 3, 7, 14) and removes after 2 consecutive correct reviews", () => {
    const t0 = new Date("2026-12-16T10:00:00Z");

    expect(SRS_INTERVALS_DAYS).toEqual([1, 3, 7, 14]);
    const s1 = computeNextSrsState({ consecutiveCorrect: 0, intervalDays: 1 }, true, t0);
    expect(s1.intervalDays).toBe(3);
    expect(s1.consecutiveCorrect).toBe(1);
    expect(s1.removed).toBe(false);

    const s2 = computeNextSrsState({ consecutiveCorrect: 1, intervalDays: 3 }, true, t0);
    expect(s2.intervalDays).toBe(7);
    expect(s2.consecutiveCorrect).toBe(2);
    expect(s2.removed).toBe(true);

    const s3 = computeNextSrsState({ consecutiveCorrect: 1, intervalDays: 7 }, true, t0);
    expect(s3.intervalDays).toBe(14);

    const reset = computeNextSrsState({ consecutiveCorrect: 1, intervalDays: 7 }, false, t0);
    expect(reset.intervalDays).toBe(1);
    expect(reset.consecutiveCorrect).toBe(0);
    expect(reset.removed).toBe(false);

    // End-to-end DB wrong_bank check: wrong -> correct (stays, interval 3) -> wrong (resets to 1) -> correct -> correct (removed)
    const rawQ2 = loadRawQuestions().find((q) => q.id === "Q002")!;
    const wrongOpt = rawQ2.correct_answer === "a" ? "b" : "a";

    const r1 = submitAnswer(db, {
      questionId: "Q002",
      selectedOption: wrongOpt,
      confidence: "unsure",
      now: t0,
    });
    expect(r1.wrong_bank_status).toMatchObject({
      inBank: true,
      removed: false,
      consecutiveCorrect: 0,
      intervalDays: 1,
    });

    const r2 = submitAnswer(db, {
      questionId: "Q002",
      selectedOption: rawQ2.correct_answer,
      confidence: "sure",
      mode: "wrong_bank",
      now: t0,
    });
    expect(r2.wrong_bank_status).toMatchObject({
      inBank: true,
      removed: false,
      consecutiveCorrect: 1,
      intervalDays: 3,
    });

    const r3 = submitAnswer(db, {
      questionId: "Q002",
      selectedOption: wrongOpt,
      confidence: "guessed",
      mode: "wrong_bank",
      now: t0,
    });
    expect(r3.wrong_bank_status).toMatchObject({
      inBank: true,
      removed: false,
      consecutiveCorrect: 0,
      intervalDays: 1,
    });

    const r4 = submitAnswer(db, {
      questionId: "Q002",
      selectedOption: rawQ2.correct_answer,
      confidence: "sure",
      mode: "wrong_bank",
      now: t0,
    });
    expect(r4.wrong_bank_status.consecutiveCorrect).toBe(1);
    expect(r4.wrong_bank_status.removed).toBe(false);

    const r5 = submitAnswer(db, {
      questionId: "Q002",
      selectedOption: rawQ2.correct_answer,
      confidence: "sure",
      mode: "wrong_bank",
      now: t0,
    });
    expect(r5.wrong_bank_status).toMatchObject({
      inBank: false,
      removed: true,
      consecutiveCorrect: 2,
    });
  });
});

