import { afterEach, beforeEach, describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type Database from "better-sqlite3";
import { createSession } from "@/lib/auth";
import { createDb, LEGACY_USER_ID, resetDbForTests } from "@/lib/db";
import { clearQuestionCachesForTests, loadRawQuestions } from "@/lib/questions";
import { createExam, getExamPublic } from "@/lib/exam";
import { buildPrintablePaperChunks } from "@/lib/print";
import { submitAnswer, tagMistake } from "@/lib/answers";
import { getProgressReport } from "@/lib/progress";
import { GET as getWrongBankRoute } from "@/app/api/wrong-bank/route";

describe("Additional Features 7-9: Print view, Study plan, and Mistake queue", () => {
  let tmpDir: string;
  let dbPath: string;
  let db: Database.Database;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "insureques-f79-"));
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

  it("print view chunks every 25 questions and contains no correct_answer, explanation_ml, or page_image", () => {
    const created = createExam(db, {
      questionCount: 50,
      timeLimitMinutes: 60,
    });
    const pub = getExamPublic(db, created.exam.id)!;
    const chunks = buildPrintablePaperChunks(pub.questions, 25);
    expect(chunks).toHaveLength(2);
    expect(chunks[0]).toHaveLength(25);
    expect(chunks[1]).toHaveLength(25);

    const serialized = JSON.stringify(chunks);
    expect(serialized).not.toContain("correct_answer");
    expect(serialized).not.toContain("explanation_ml");
    expect(serialized).not.toContain("page_image");
  });

  it("suggests 3 topics to study next with 1-sentence reason", () => {
    const qClaims = loadRawQuestions().find((q) => q.id === "Q046")!;
    const wrongOpt = qClaims.correct_answer === "a" ? "b" : "a";
    submitAnswer(db, {
      questionId: "Q046",
      selectedOption: wrongOpt,
      confidence: "sure",
      localDate: "2026-12-16",
    });

    const report = getProgressReport(db, "2026-12-16");
    expect(report.studyPlan).toHaveLength(3);
    for (const s of report.studyPlan) {
      expect(s.reason.length).toBeGreaterThan(10);
      expect(s.reason.endsWith(".")).toBe(true);
    }
  });

  it("provides tailored mistake review queue prompts for misread, confused_options, and didnt_know", async () => {
    const raw = loadRawQuestions();
    const q1 = raw.find((q) => q.id === "Q001")!; // contains glossary term (ഇന്‍കോണ്ടസ്റ്റബിലിറ്റി)
    const q2 = raw.find((q) => q.id === "Q002")!;
    const q3 = raw.find((q) => q.id === "Q003")!;

    const a1 = submitAnswer(db, {
      questionId: q1.id,
      selectedOption: q1.correct_answer === "a" ? "b" : "a",
      confidence: "guessed",
    });
    tagMistake(db, {
      attemptId: a1.attemptId,
      questionId: q1.id,
      mistakeTag: "didnt_know",
    });

    const wrong2 = q2.correct_answer === "a" ? "b" : "a";
    const a2 = submitAnswer(db, {
      questionId: q2.id,
      selectedOption: wrong2,
      confidence: "unsure",
    });
    tagMistake(db, {
      attemptId: a2.attemptId,
      questionId: q2.id,
      mistakeTag: "confused_options",
      confusedWithOption: q2.correct_answer,
    });

    const a3 = submitAnswer(db, {
      questionId: q3.id,
      selectedOption: q3.correct_answer === "a" ? "b" : "a",
      confidence: "sure",
    });
    tagMistake(db, {
      attemptId: a3.attemptId,
      questionId: q3.id,
      mistakeTag: "misread",
    });

    const { rawToken } = createSession(db, LEGACY_USER_ID);
    const res = await getWrongBankRoute(
      new Request("http://localhost:3000/api/wrong-bank", {
        headers: { Cookie: `iq_session=${rawToken}` },
      })
    );
    const data = await res.json();
    expect(data.total).toBe(3);

    const byId = new Map<string, Record<string, unknown>>(
      data.items.map((item: { question: { id: string } }) => [
        item.question.id,
        item,
      ])
    );

    const item1 = byId.get("Q001") as { glossaryMatches: unknown[] };
    expect(item1.glossaryMatches.length).toBeGreaterThan(0);

    const item2 = byId.get("Q002") as { confusedPair: { first: unknown; second: unknown } | null };
    expect(item2.confusedPair).not.toBeNull();

    const item3 = byId.get("Q003") as { pageImageUrl: string; lastMistakeTag: string };
    expect(item3.lastMistakeTag).toBe("misread");
    expect(item3.pageImageUrl).toContain("questionId=Q003");
  });
});

