import { afterEach, beforeEach, describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type Database from "better-sqlite3";
import { createDb, resetDbForTests } from "@/lib/db";
import { clearQuestionCachesForTests, loadRawQuestions } from "@/lib/questions";
import { submitAnswer, tagMistake } from "@/lib/answers";
import { getProgressReport } from "@/lib/progress";

describe("Phase 2 Step 4: Progress, Sure-but-wrong, and Mistake tags", () => {
  let tmpDir: string;
  let dbPath: string;
  let db: Database.Database;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "insureques-prog-"));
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

  it("tracks sure-but-wrong list and most common mistake tag", () => {
    const raw = loadRawQuestions();
    const q1 = raw.find((q) => q.id === "Q001")!;
    const q3 = raw.find((q) => q.id === "Q003")!;
    const wrong1 = q1.correct_answer === "a" ? "b" : "a";
    const wrong3 = q3.correct_answer === "a" ? "b" : "a";

    const a1 = submitAnswer(db, {
      questionId: "Q001",
      selectedOption: wrong1,
      confidence: "sure",
      localDate: "2026-12-16",
    });
    tagMistake(db, {
      attemptId: a1.attemptId,
      questionId: "Q001",
      mistakeTag: "misread",
    });

    const a3 = submitAnswer(db, {
      questionId: "Q003",
      selectedOption: wrong3,
      confidence: "guessed",
      localDate: "2026-12-16",
    });
    tagMistake(db, {
      attemptId: a3.attemptId,
      questionId: "Q003",
      mistakeTag: "misread",
    });

    const report = getProgressReport(db, "2026-12-16");
    expect(report.totalUsable).toBe(278);
    expect(report.attemptedDistinct).toBe(2);
    expect(report.wrongBankCount).toBe(2);
    expect(report.sureButWrong).toHaveLength(1);
    expect(report.sureButWrong[0].questionId).toBe("Q001");
    expect(report.mostCommonMistake).toEqual({ tag: "misread", count: 2 });
  });
});

