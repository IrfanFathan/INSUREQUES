import type Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import type {
  MergedQuestion,
  PublicQuestion,
  QuestionOverride,
  RawQuestion,
  SourceIssueQuestion,
  TopicEntry,
  TopicId,
} from "./types";

export const EXCLUDED_QUESTION_IDS = new Set(["Q131", "Q276"]);

// Per project specification: Q002 keeps its review flag alongside the
// questions flagged in questions.corrected.json (Q071, Q138, Q166, Q227, Q264, Q266).
export const PRESERVED_FLAG_IDS = new Set(["Q002"]);

export const SOURCE_NOTE_TEXT = "Source text may have errors - report";

let cachedRawQuestions: readonly RawQuestion[] | null = null;
let cachedTopicsMap: Readonly<Record<string, TopicEntry>> | null = null;

export function getQuestionsFilePath(): string {
  return path.resolve(process.cwd(), "data/questions.corrected.json");
}

export function getTopicsFilePath(): string {
  return path.resolve(process.cwd(), "data/topics.json");
}

export function loadRawQuestions(): readonly RawQuestion[] {
  if (!cachedRawQuestions) {
    const rawText = fs.readFileSync(getQuestionsFilePath(), "utf8");
    const parsed = JSON.parse(rawText) as RawQuestion[];
    cachedRawQuestions = Object.freeze(parsed);
  }
  return cachedRawQuestions;
}

export function loadTopicsMap(): Readonly<Record<string, TopicEntry>> {
  if (!cachedTopicsMap) {
    const topicsPath = getTopicsFilePath();
    if (!fs.existsSync(topicsPath)) {
      return {};
    }
    const rawText = fs.readFileSync(topicsPath, "utf8");
    const parsed = JSON.parse(rawText) as Record<string, TopicEntry>;
    cachedTopicsMap = Object.freeze(parsed);
  }
  return cachedTopicsMap;
}

export function clearQuestionCachesForTests(): void {
  cachedRawQuestions = null;
  cachedTopicsMap = null;
}

export function parseQuestionNumber(id: string): number {
  const num = Number.parseInt(id.replace(/^Q/i, ""), 10);
  return Number.isNaN(num) ? 0 : num;
}

export function isExcludedQuestion(id: string): boolean {
  return EXCLUDED_QUESTION_IDS.has(id);
}

export function getAllQuestionIdsSet(): Set<string> {
  return new Set(loadRawQuestions().map((q) => q.id));
}

export function getUsableQuestionIdsSet(): Set<string> {
  return new Set(
    loadRawQuestions()
      .filter((q) => !isExcludedQuestion(q.id))
      .map((q) => q.id)
  );
}

interface TopicOverrideRow {
  question_id: string;
  topic: TopicId;
  unsure: number;
}

export function getMergedQuestions(
  db: Database.Database,
  options: { includeExcluded?: boolean } = {}
): MergedQuestion[] {
  const rawQuestions = loadRawQuestions();
  const topicsMap = loadTopicsMap();

  const overrideRows = db
    .prepare(`SELECT * FROM question_overrides`)
    .all() as QuestionOverride[];
  const overrideMap = new Map<string, QuestionOverride>();
  for (const row of overrideRows) {
    overrideMap.set(row.question_id, row);
  }

  const topicOverrideRows = db
    .prepare(`SELECT question_id, topic, unsure FROM topic_overrides`)
    .all() as TopicOverrideRow[];
  const topicOverrideMap = new Map<string, TopicOverrideRow>();
  for (const row of topicOverrideRows) {
    topicOverrideMap.set(row.question_id, row);
  }

  const merged: MergedQuestion[] = [];
  for (const raw of rawQuestions) {
    if (!options.includeExcluded && isExcludedQuestion(raw.id)) {
      continue;
    }
    const ov = overrideMap.get(raw.id);
    const topicEntry = topicsMap[raw.id];
    const topicOv = topicOverrideMap.get(raw.id);

    const baseNeedsReview =
      Boolean(raw.needs_review) || PRESERVED_FLAG_IDS.has(raw.id);
    const needsReview =
      ov && ov.needs_review !== null
        ? Boolean(ov.needs_review)
        : baseNeedsReview;

    const topic: TopicId = topicOv
      ? topicOv.topic
      : (topicEntry?.topic ?? "other");
    const topicUnsure = topicOv
      ? Boolean(topicOv.unsure)
      : Boolean(topicEntry?.unsure);

    merged.push({
      id: raw.id,
      source_page: raw.source_page,
      page_image: raw.page_image,
      question_ml: ov?.question_ml ?? raw.question_ml,
      options: {
        a: ov?.option_a ?? raw.options.a,
        b: ov?.option_b ?? raw.options.b,
        c: ov?.option_c ?? raw.options.c,
        d: ov?.option_d ?? raw.options.d,
      },
      correct_answer: raw.correct_answer,
      answer_source: raw.answer_source,
      explanation_ml: ov?.explanation_ml ?? raw.explanation_ml,
      explanation_status: ov?.explanation_status ?? null,
      confidence: raw.confidence,
      needs_review: needsReview,
      review_reason:
        ov?.review_reason !== null && ov?.review_reason !== undefined
          ? ov.review_reason
          : raw.review_reason,
      has_override: Boolean(ov),
      topic,
      topic_unsure: topicUnsure,
    });
  }
  return merged;
}

export function getMergedQuestionById(
  db: Database.Database,
  id: string,
  options: { includeExcluded?: boolean } = {}
): MergedQuestion | null {
  if (!options.includeExcluded && isExcludedQuestion(id)) {
    return null;
  }
  const all = getMergedQuestions(db, options);
  return all.find((q) => q.id === id) ?? null;
}

export function toPublicQuestion(
  q: MergedQuestion,
  bookmarkedIds?: Set<string>
): PublicQuestion {
  return {
    id: q.id,
    number: parseQuestionNumber(q.id),
    source_page: q.source_page,
    page_image: q.page_image,
    question_ml: q.question_ml,
    options: {
      a: q.options.a,
      b: q.options.b,
      c: q.options.c,
      d: q.options.d,
    },
    confidence: q.confidence,
    needs_review: q.needs_review,
    review_reason: q.review_reason,
    topic: q.topic,
    topic_unsure: q.topic_unsure,
    bookmarked: bookmarkedIds ? bookmarkedIds.has(q.id) : false,
  };
}

export function getSourceIssues(db: Database.Database): SourceIssueQuestion[] {
  const all = getMergedQuestions(db, { includeExcluded: true });
  return all
    .filter((q) => isExcludedQuestion(q.id))
    .map((q) => ({
      id: q.id,
      number: parseQuestionNumber(q.id),
      source_page: q.source_page,
      page_image: q.page_image,
      question_ml: q.question_ml,
      options: q.options,
      review_reason: q.review_reason,
    }));
}

