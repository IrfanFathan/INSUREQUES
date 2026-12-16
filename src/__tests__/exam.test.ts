import { afterEach, beforeEach, describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type Database from "better-sqlite3";
import { createDb, resetDbForTests } from "@/lib/db";
import { clearQuestionCachesForTests, loadRawQuestions } from "@/lib/questions";
import { createExam, getExamPublic, submitExam } from "@/lib/exam";
import { shouldAutoSubmitExam } from "@/lib/exam-timer";

describe("Phase 2 Step 5: Exam mode and print-safe payloads", () => {
  let tmpDir: string;
  let dbPath: string;
  let db: Database.Database;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "insureques-exam-"));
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

  it("excludes Q131 and Q276 from exam pools and strips answers/explanations before submission", () => {
    const created = createExam(db, {
      questionCount: 100,
      timeLimitMinutes: 120,
    });
    expect(created.questions).toHaveLength(100);
    const ids = new Set(created.questions.map((q) => q.id));
    expect(ids.has("Q131")).toBe(false);
    expect(ids.has("Q276")).toBe(false);

    for (const q of created.questions) {
      expect("correct_answer" in q).toBe(false);
      expect("explanation_ml" in q).toBe(false);
    }

    const fetched = getExamPublic(db, created.exam.id);
    expect(fetched?.questions).toHaveLength(100);
    for (const q of fetched!.questions) {
      expect("correct_answer" in q).toBe(false);
      expect("explanation_ml" in q).toBe(false);
    }
  });

  it("grades exam submission and returns score, time per question, and wrong list", () => {
    const created = createExam(db, {
      questionCount: 25,
      timeLimitMinutes: 30,
    });
    const rawMap = new Map(loadRawQuestions().map((q) => [q.id, q]));
    const answers: Record<string, "a" | "b" | "c" | "d"> = {};

    // Answer first 10 correctly, rest wrong
    created.questions.forEach((q, idx) => {
      const raw = rawMap.get(q.id)!;
      if (idx < 10) {
        answers[q.id] = raw.correct_answer;
      } else {
        answers[q.id] = raw.correct_answer === "a" ? "b" : "a";
      }
    });

    const result = submitExam(db, {
      examId: created.exam.id,
      answers,
      elapsedSeconds: 500,
      localDate: "2026-12-16",
    });
    expect(result.score).toBe(10);
    expect(result.total).toBe(25);
    expect(result.secondsPerQuestion).toBe(20);
    expect(result.wrongQuestions).toHaveLength(15);
  });

  it("AUD-16: stops timer auto-submit loop when submitError is present and keeps Retry Submit control", () => {
    expect(
      shouldAutoSubmitExam({
        examId: "exam-1",
        hasResult: false,
        submitError: null,
        submitting: false,
        secondsLeft: 0,
      })
    ).toBe(true);

    expect(
      shouldAutoSubmitExam({
        examId: "exam-1",
        hasResult: false,
        submitError: "Failed to submit exam. Please retry.",
        submitting: false,
        secondsLeft: 0,
      })
    ).toBe(false);

    expect(
      shouldAutoSubmitExam({
        examId: "exam-1",
        hasResult: false,
        submitError: null,
        submitting: true,
        secondsLeft: 0,
      })
    ).toBe(false);

    const examPageSrc = fs.readFileSync(
      path.resolve(process.cwd(), "src/app/exam/page.tsx"),
      "utf8"
    );
    expect(examPageSrc).toContain("shouldAutoSubmitExam(");
    expect(examPageSrc).toContain("Retry Submit");
  });
});

