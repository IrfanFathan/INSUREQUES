import { afterEach, beforeEach, describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type Database from "better-sqlite3";
import { createDb, resetDbForTests } from "@/lib/db";
import { clearQuestionCachesForTests, loadRawQuestions } from "@/lib/questions";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { submitAnswer, tagMistake } from "@/lib/answers";
import { getProgressReport } from "@/lib/progress";
import {
  ConfidenceAccuracyChart,
  MistakeTagsChart,
  RangeAccuracyChart,
  TopicAccuracyChart,
} from "@/components/ProgressCharts";

(globalThis as { React?: typeof React }).React = React;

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

  it("Step 3.6: chart components render text summary, Show as table alternative, and under-5 message", () => {
    const sampleReport = getProgressReport(db, "2026-12-16");

    // Below 5 attempts threshold -> shows "Not enough attempts yet (0 of 5)"
    const underRangeHtml = renderToStaticMarkup(
      React.createElement(RangeAccuracyChart, { byRange: sampleReport.byRange })
    );
    expect(underRangeHtml).toContain("Not enough attempts yet (0 of 5)");
    expect(underRangeHtml).toContain("Show as table");
    expect(underRangeHtml).toContain("No range attempts recorded yet");

    const underConfHtml = renderToStaticMarkup(
      React.createElement(ConfidenceAccuracyChart, {
        byConfidence: sampleReport.byConfidence,
      })
    );
    expect(underConfHtml).toContain("Not enough attempts yet (0 of 5)");
    expect(underConfHtml).toContain("Show as table");

    const underMistakeHtml = renderToStaticMarkup(
      React.createElement(MistakeTagsChart, {
        mistakeCounts: sampleReport.mistakeCounts,
      })
    );
    expect(underMistakeHtml).toContain("Not enough attempts yet (0 of 5)");
    expect(underMistakeHtml).toContain("Show as table");

    const underTopicHtml = renderToStaticMarkup(
      React.createElement(TopicAccuracyChart, { byTopic: sampleReport.byTopic })
    );
    expect(underTopicHtml).toContain("Not enough attempts yet (0 of 5)");
    expect(underTopicHtml).toContain("Show as table");

    // Table mode renders accessible <table> with summary for all 4 chart components
    const tableRangeHtml = renderToStaticMarkup(
      React.createElement(RangeAccuracyChart, {
        byRange: [
          { label: "Q001–Q050", start: 1, end: 50, attempted: 6, correct: 4, accuracyPct: 67 },
        ],
        showTableDefault: true,
      })
    );
    expect(tableRangeHtml).toContain("<table");
    expect(tableRangeHtml).toContain("Across 6 attempts");

    const tableConfHtml = renderToStaticMarkup(
      React.createElement(ConfidenceAccuracyChart, {
        byConfidence: [
          { confidence: "sure", total: 5, correct: 3, accuracyPct: 60 },
          { confidence: "unsure", total: 2, correct: 1, accuracyPct: 50 },
          { confidence: "guessed", total: 1, correct: 0, accuracyPct: 0 },
        ],
        showTableDefault: true,
      })
    );
    expect(tableConfHtml).toContain("<table");
    expect(tableConfHtml).toContain("40%");

    const tableMistakeHtml = renderToStaticMarkup(
      React.createElement(MistakeTagsChart, {
        mistakeCounts: [{ tag: "misread", count: 5 }],
        showTableDefault: true,
      })
    );
    expect(tableMistakeHtml).toContain("<table");
    expect(tableMistakeHtml).toContain("Misread the question");

    const tableTopicHtml = renderToStaticMarkup(
      React.createElement(TopicAccuracyChart, {
        byTopic: [
          {
            topic: "policy_basics",
            label: "Policy Basics",
            totalQuestions: 50,
            attempted: 6,
            correct: 5,
            accuracyPct: 83,
            sureWrongCount: 0,
          },
        ],
        showTableDefault: true,
      })
    );
    expect(tableTopicHtml).toContain("<table");
    expect(tableTopicHtml).toContain("Policy Basics");
  });
});

