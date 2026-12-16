import { afterEach, beforeEach, describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type Database from "better-sqlite3";
import { createDb, resetDbForTests } from "@/lib/db";
import { clearQuestionCachesForTests, loadRawQuestions } from "@/lib/questions";
import { submitAnswer } from "@/lib/answers";
import {
  BackupValidationError,
  exportProgressBackup,
  importProgressBackup,
} from "@/lib/backup";
import { matchesExactQuery } from "@/lib/search";
import { GET as getSearchRoute } from "@/app/api/questions/route";

describe("Additional Features 4-6: Exact Search & Progress Backup", () => {
  let tmpDir: string;
  let dbPath: string;
  let db: Database.Database;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "insureques-f46-"));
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

  it("search matches exact Malayalam/English characters and does not equate ZWJ vs non-ZWJ", async () => {
    const q1 = loadRawQuestions().find((q) => q.id === "Q001")!;
    // Q001 contains chillu with ZWJ (\u200d) e.g. 'ആര്‍ക്കാണ്'
    const withZwj = "ആര്‍ക്കാണ്";
    const withoutZwj = withZwj.replace(/\u200d/g, "");

    expect(withZwj).not.toBe(withoutZwj);
    expect(matchesExactQuery(q1, withZwj)).toBe(true);
    expect(matchesExactQuery(q1, withoutZwj)).toBe(false);

    const res = await getSearchRoute(
      new Request(
        `http://localhost:3000/api/questions?q=${encodeURIComponent("ULIP")}`
      )
    );
    const json = await res.json();
    expect(json.total).toBeGreaterThan(0);
    expect(json.questions.every((q: { source_page: number }) => q.source_page >= 1)).toBe(true);
  });

  it("exports progress backup and rejects imports with unknown question IDs without overwriting existing data", () => {
    submitAnswer(db, {
      questionId: "Q001",
      selectedOption: "b",
      confidence: "sure",
      localDate: "2026-12-16",
    });

    const exported = exportProgressBackup(db);
    expect(exported.attempts).toHaveLength(1);

    // Attempt import containing an unknown question ID -> must reject and NOT overwrite existing Q001 attempt
    const badBackup = {
      ...exported,
      attempts: [
        ...exported.attempts,
        {
          question_id: "Q999",
          selected_option: "a",
          is_correct: 1,
          confidence: "sure",
          mistake_tag: null,
          mode: "practice",
          exam_id: null,
          time_spent_ms: 0,
          local_date: "2026-12-16",
          created_at: new Date().toISOString(),
        },
      ],
    };

    expect(() => importProgressBackup(db, badBackup)).toThrowError(
      BackupValidationError
    );

    // Verify existing data is untouched
    const afterFailedImport = exportProgressBackup(db);
    expect(afterFailedImport.attempts).toHaveLength(1);
    expect(afterFailedImport.attempts[0].question_id).toBe("Q001");

    // Verify valid round-trip import succeeds
    const validRes = importProgressBackup(db, exported);
    expect(validRes.importedAttempts).toBe(1);
  });
});

