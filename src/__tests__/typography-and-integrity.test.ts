import { afterEach, beforeEach, describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

// tsconfig uses jsx: "preserve"; expose React for Vitest esbuild classic JSX transform
(globalThis as { React?: typeof React }).React = React;
import postcss from "postcss";
import tailwindcss from "@tailwindcss/postcss";
import type Database from "better-sqlite3";
import { createDb, resetDbForTests } from "@/lib/db";
import {
  clearQuestionCachesForTests,
  getMergedQuestions,
  loadRawQuestions,
} from "@/lib/questions";
import { GET as getQuestionsRoute } from "@/app/api/questions/route";
import { GET as getQuestionByIdRoute } from "@/app/api/questions/[id]/route";
import { BilingualText } from "@/components/BilingualText";
import { MalayalamTextWithGlossary } from "@/components/MalayalamTextWithGlossary";
import { QuestionCard } from "@/components/QuestionCard";
import type { GlossaryTerm, PublicQuestion, RawQuestion } from "@/lib/types";

function collectMlOpeningTags(src: string): string[] {
  const tags: string[] = [];
  let i = 0;
  while (i < src.length) {
    if (src[i] === "<" && /[a-zA-Z]/.test(src[i + 1] ?? "")) {
      const start = i;
      let braceDepth = 0;
      let quote: string | null = null;
      i++;
      while (i < src.length) {
        const ch = src[i];
        if (quote) {
          if (ch === "\\") i++;
          else if (ch === quote) quote = null;
        } else if (ch === '"' || ch === "'" || ch === "`") {
          quote = ch;
        } else if (ch === "{") {
          braceDepth++;
        } else if (ch === "}") {
          if (braceDepth > 0) braceDepth--;
        } else if (ch === ">" && braceDepth === 0) {
          const tag = src.slice(start, i + 1);
          if (/\blang=(?:"ml"|\{"ml"\})/.test(tag)) {
            tags.push(tag);
          }
          break;
        }
        i++;
      }
    }
    i++;
  }
  return tags;
}

function collectTsxFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...collectTsxFiles(full));
    } else if (entry.name.endsWith(".tsx")) {
      out.push(full);
    }
  }
  return out;
}

describe("Step 2.4: Typography tokens, lang attributes, API exclusion & Malayalam byte-identity", () => {
  let tmpDir: string;
  let dbPath: string;
  let db: Database.Database;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "insureques-step24-"));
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

  it("preserves Step 1 tokens, defines all Step 2.2 type scale tokens, and compiles [lang=\"ml\"] to --font-ml", async () => {
    const tokensCss = fs.readFileSync(
      path.join(process.cwd(), "src/styles/tokens.css"),
      "utf8"
    );
    const globalsCss = fs.readFileSync(
      path.join(process.cwd(), "src/app/globals.css"),
      "utf8"
    );

    expect(tokensCss).toContain("--border-input: #918e89;");
    expect(tokensCss).toContain("--text-muted: #6e6d69;");
    expect(tokensCss).toContain("--token-text-page-title: 26px;");
    expect(tokensCss).toContain("--token-text-section-label: 11px;");
    expect(tokensCss).toContain("--token-text-kpi-label: 11px;");
    expect(tokensCss).toContain("--token-text-kpi: 26px;");
    expect(tokensCss).toContain("--token-text-body: 14px;");
    expect(tokensCss).toContain("--token-text-table: 13px;");
    expect(tokensCss).toContain("--token-text-ml-body: 16px;");
    expect(tokensCss).toContain("--token-text-helper: 12px;");
    expect(tokensCss).toContain("--leading-ml: 1.7;");

    const compiled = await postcss([tailwindcss()]).process(globalsCss, {
      from: path.join(process.cwd(), "src/app/globals.css"),
    });
    expect(compiled.css).toMatch(
      /\[lang=(?:"ml"|ml)\]\s*\{[^}]*font-family:\s*var\(--font-ml\)/
    );
    expect(compiled.css).toMatch(
      /\[lang=(?:"ml"|ml)\]\s*\{[^}]*line-height:\s*var\(--leading-ml\)/
    );
    expect(compiled.css).toMatch(
      /\.text-ml-body\s*\{[^}]*font-size:\s*var\(--token-text-ml-body\)/
    );
    expect(compiled.css).toMatch(
      /\.text-helper\s*\{[^}]*font-size:\s*var\(--token-text-helper\)/
    );
  });

  it("ensures no text-xs or sub-12px classes exist in TSX and every lang=\"ml\" element uses >= 16px and --font-ml", () => {
    const tsxFiles = [
      ...collectTsxFiles(path.join(process.cwd(), "src/app")),
      ...collectTsxFiles(path.join(process.cwd(), "src/components")),
    ];
    expect(tsxFiles.length).toBeGreaterThan(10);

    for (const file of tsxFiles) {
      const src = fs.readFileSync(file, "utf8");
      const rel = path.relative(process.cwd(), file);

      expect(src, `${rel} should not use text-xs`).not.toMatch(/\btext-xs\b/);
      expect(src, `${rel} should not use sub-12px arbitrary text`).not.toMatch(
        /\btext-\[(?:[0-9]|10|11)px\]/
      );

      // Every tag carrying lang="ml" must not override font-family with font-sans/font-mono/font-ui
      // and must size text via text-ml-body or text-base/text-lg (>= 16px).
      for (const attrs of collectMlOpeningTags(src)) {
        expect(
          attrs,
          `${rel} lang="ml" element should not override --font-ml`
        ).not.toMatch(/\bfont-(?:sans|mono|ui)\b/);
        expect(
          attrs,
          `${rel} lang="ml" element should use text-ml-body (>= 16px): ${attrs}`
        ).toMatch(/\b(?:text-ml-body|text-base|text-lg)\b/);
      }
    }
  });

  it("renders QuestionCard, MalayalamTextWithGlossary, and BilingualText with lang=\"ml\" >= 16px and no pre-submit answer leaks", () => {
    const rawList = loadRawQuestions();
    const mergedList = getMergedQuestions(db);
    const q1 = rawList.find((q) => q.id === "Q001")!;
    const qWithExpl = rawList.find((q) => q.explanation_ml.trim().length > 0);
    const q2 = mergedList.find((q) => q.id === "Q002")!;
    const q266 = mergedList.find((q) => q.id === "Q266")!;
    const glossary: GlossaryTerm[] = JSON.parse(
      fs.readFileSync(path.join(process.cwd(), "data/glossary.json"), "utf8")
    );

    const toPublic = (raw: RawQuestion): PublicQuestion => ({
      id: raw.id,
      number: raw.number,
      source_page: raw.source_page,
      question_ml: raw.question_ml,
      options: raw.options,
      needs_review: raw.needs_review,
      review_reason: raw.review_reason,
      topic: "policy_basics",
      topic_unsure: false,
      bookmarked: false,
    });

    const targetRaw = qWithExpl ?? q1;
    const html = renderToStaticMarkup(
      React.createElement(QuestionCard, {
        question: toPublic(targetRaw),
        glossary,
      })
    );
    expect(html).toContain('lang="ml"');
    expect(html).toContain('lang="en"');
    expect(html).toContain("text-ml-body");
    expect(html).not.toContain("text-xs");
    if (targetRaw.explanation_ml) {
      expect(html).not.toContain(targetRaw.explanation_ml);
    }
    expect(html).not.toContain("Explanation");

    // Q002 & Q266 mixed-language review_reason renders Malayalam runs with lang="ml" and text-ml-body
    const q2Html = renderToStaticMarkup(
      React.createElement(QuestionCard, {
        question: { ...q2, bookmarked: false },
        glossary,
      })
    );
    expect(q2Html).toContain("Source text may have errors");

    const q266ReasonHtml = renderToStaticMarkup(
      React.createElement(BilingualText, { text: q266.review_reason })
    );
    expect(q266ReasonHtml).toContain('lang="ml" class="text-ml-body"');
    expect(q266ReasonHtml).toContain('lang="en"');

    const mlGlossaryHtml = renderToStaticMarkup(
      React.createElement(MalayalamTextWithGlossary, {
        text: q1.question_ml,
        glossary,
      })
    );
    expect(mlGlossaryHtml).toContain('lang="ml"');
    expect(mlGlossaryHtml).toContain("text-ml-body");
  });

  it("keeps question API JSON free of correct_answer and explanation_ml, excludes Q131/Q276, keeps Q002 flag, and preserves byte-identical Malayalam text", async () => {
    const correctedRaw: RawQuestion[] = JSON.parse(
      fs.readFileSync(
        path.join(process.cwd(), "data/questions.corrected.json"),
        "utf8"
      )
    );
    const correctedById = new Map(correctedRaw.map((q) => [q.id, q]));

    const res = await getQuestionsRoute(
      new Request("http://localhost:3000/api/questions?mode=sequential")
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.total).toBe(278);
    expect(data.questions).toHaveLength(278);

    const apiIds = new Set(data.questions.map((q: PublicQuestion) => q.id));
    expect(apiIds.has("Q131")).toBe(false);
    expect(apiIds.has("Q276")).toBe(false);

    const q002 = data.questions.find((q: PublicQuestion) => q.id === "Q002");
    expect(q002?.needs_review).toBe(true);

    for (const q of data.questions as PublicQuestion[]) {
      expect("correct_answer" in q).toBe(false);
      expect("explanation_ml" in q).toBe(false);

      const expected = correctedById.get(q.id)!;
      expect(expected).toBeDefined();

      expect(
        Buffer.compare(
          Buffer.from(q.question_ml, "utf8"),
          Buffer.from(expected.question_ml, "utf8")
        ),
        `${q.id} question_ml must be byte-identical to questions.corrected.json`
      ).toBe(0);

      for (const opt of ["a", "b", "c", "d"] as const) {
        expect(
          Buffer.compare(
            Buffer.from(q.options[opt], "utf8"),
            Buffer.from(expected.options[opt], "utf8")
          ),
          `${q.id} options.${opt} must be byte-identical to questions.corrected.json`
        ).toBe(0);
      }
    }

    // Spot-check single question endpoint too
    const singleRes = await getQuestionByIdRoute(
      new Request("http://localhost:3000/api/questions/Q002"),
      { params: Promise.resolve({ id: "Q002" }) }
    );
    expect(singleRes.status).toBe(200);
    const singleData = await singleRes.json();
    expect("correct_answer" in singleData.question).toBe(false);
    expect("explanation_ml" in singleData.question).toBe(false);
    expect(singleData.question.needs_review).toBe(true);
    expect(getMergedQuestions(db)).toHaveLength(278);
  });
});
