import type Database from "better-sqlite3";
import { LEGACY_USER_ID } from "./db";
import { TOPIC_LABELS, ALL_TOPICS } from "./labels";
import {
  getMergedQuestions,
  parseQuestionNumber,
  toPublicQuestion,
} from "./questions";
import { formatLocalDate, getStreakSummary, type StreakSummary } from "./streak";
import type { ConfidenceLevel, MistakeTag, OptionKey, TopicId } from "./types";

export interface RangeStat {
  label: string;
  start: number;
  end: number;
  attempted: number;
  correct: number;
  accuracyPct: number;
}

export interface ConfidenceStat {
  confidence: ConfidenceLevel;
  total: number;
  correct: number;
  accuracyPct: number;
}

export interface MistakeStat {
  tag: MistakeTag;
  count: number;
}

export interface TopicStat {
  topic: TopicId;
  label: string;
  totalQuestions: number;
  attempted: number;
  correct: number;
  accuracyPct: number;
  sureWrongCount: number;
}

export interface StudySuggestion {
  topic: TopicId;
  label: string;
  reason: string;
}

export interface SureButWrongItem {
  attemptId: number;
  questionId: string;
  sourcePage: number;
  questionMl: string;
  selectedOption: OptionKey;
  mistakeTag: MistakeTag | null;
  createdAt: string;
}

export interface ProgressReport {
  totalUsable: number;
  attemptedDistinct: number;
  totalAttempts: number;
  correctAttempts: number;
  accuracyPct: number;
  wrongBankCount: number;
  dueWrongBankCount: number;
  bookmarksCount: number;
  continueQuestionId: string;
  streak: StreakSummary;
  sureButWrong: SureButWrongItem[];
  byRange: RangeStat[];
  byConfidence: ConfidenceStat[];
  mistakeCounts: MistakeStat[];
  mostCommonMistake: MistakeStat | null;
  byTopic: TopicStat[];
  studyPlan: StudySuggestion[];
  unsureTopicQuestions: { id: string; topic: TopicId; source_page: number; question_ml: string }[];
}

const RANGES = [
  { label: "Q001–Q050", start: 1, end: 50 },
  { label: "Q051–Q100", start: 51, end: 100 },
  { label: "Q101–Q150", start: 101, end: 150 },
  { label: "Q151–Q200", start: 151, end: 200 },
  { label: "Q201–Q250", start: 201, end: 250 },
  { label: "Q251–Q280", start: 251, end: 280 },
];

export function buildStudyPlan(topicStats: TopicStat[]): StudySuggestion[] {
  const candidates = topicStats.filter((t) => t.totalQuestions > 0);
  const scored = candidates.map((stat) => {
    // Lower score = higher priority to study next
    // Untested topics or low accuracy or high "sure but wrong" rise to the top
    const coverage = stat.attempted / stat.totalQuestions;
    const acc = stat.attempted > 0 ? stat.accuracyPct / 100 : 0.35;
    const priorityScore = acc * 0.7 + coverage * 0.3 - stat.sureWrongCount * 0.05;
    return { stat, priorityScore };
  });

  scored.sort((a, b) => a.priorityScore - b.priorityScore);

  return scored.slice(0, 3).map(({ stat }) => {
    const label = TOPIC_LABELS[stat.topic];
    let reason: string;
    if (stat.attempted === 0) {
      reason = `Not yet practiced on ${label.toLowerCase()} (0 of ${stat.totalQuestions} questions attempted).`;
    } else if (stat.sureWrongCount > 0 && stat.accuracyPct < 75) {
      reason = `Low accuracy on ${label.toLowerCase()} (${stat.correct} of ${stat.attempted} correct, ${stat.sureWrongCount} sure-but-wrong).`;
    } else if (stat.accuracyPct < 80) {
      reason = `Low accuracy on ${label.toLowerCase()} (${stat.correct} of ${stat.attempted} correct).`;
    } else {
      reason = `Needs broader coverage on ${label.toLowerCase()} (${stat.attempted} of ${stat.totalQuestions} attempted, ${stat.correct} correct).`;
    }
    return {
      topic: stat.topic,
      label,
      reason,
    };
  });
}

export function getProgressReport(
  db: Database.Database,
  todayDate: string = formatLocalDate(),
  userId: string = LEGACY_USER_ID
): ProgressReport {
  const questions = getMergedQuestions(db, { includeExcluded: false });
  const qMap = new Map(questions.map((q) => [q.id, q]));

  interface AttemptRow {
    id: number;
    question_id: string;
    selected_option: OptionKey;
    is_correct: number;
    confidence: ConfidenceLevel;
    mistake_tag: MistakeTag | null;
    created_at: string;
  }

  const attempts = db
    .prepare(
      `SELECT id, question_id, selected_option, is_correct, confidence, mistake_tag, created_at
       FROM attempts
       WHERE user_id = ?
       ORDER BY created_at DESC, id DESC`
    )
    .all(userId) as AttemptRow[];

  const attemptedIds = new Set<string>();
  let correctAttempts = 0;

  for (const a of attempts) {
    attemptedIds.add(a.question_id);
    if (a.is_correct === 1) correctAttempts += 1;
  }

  const totalAttempts = attempts.length;
  const accuracyPct =
    totalAttempts > 0 ? Math.round((correctAttempts / totalAttempts) * 100) : 0;

  const wrongBankRows = db
    .prepare(
      `SELECT question_id, next_review_at FROM wrong_bank WHERE user_id = ?`
    )
    .all(userId) as { question_id: string; next_review_at: string }[];
  const nowIso = new Date().toISOString();
  const dueWrongBankCount = wrongBankRows.filter(
    (r) => r.next_review_at <= nowIso
  ).length;

  const bookmarksCount = (
    db
      .prepare(`SELECT COUNT(*) as c FROM bookmarks WHERE user_id = ?`)
      .get(userId) as { c: number }
  ).c;

  // Continue button target: first unattempted question in sequential order, or Q001
  const nextUnattempted = questions.find((q) => !attemptedIds.has(q.id));
  const continueQuestionId = nextUnattempted?.id ?? questions[0]?.id ?? "Q001";

  // Sure but wrong (deduplicated most recent per question, or full list sorted newest first)
  const seenSureWrong = new Set<string>();
  const sureButWrong: SureButWrongItem[] = [];
  for (const a of attempts) {
    if (a.confidence === "sure" && a.is_correct === 0) {
      if (seenSureWrong.has(a.question_id)) continue;
      seenSureWrong.add(a.question_id);
      const q = qMap.get(a.question_id);
      if (!q) continue;
      sureButWrong.push({
        attemptId: a.id,
        questionId: a.question_id,
        sourcePage: q.source_page,
        questionMl: q.question_ml,
        selectedOption: a.selected_option,
        mistakeTag: a.mistake_tag,
        createdAt: a.created_at,
      });
    }
  }

  // Range stats
  const byRange: RangeStat[] = RANGES.map((r) => {
    const inRange = attempts.filter((a) => {
      const n = parseQuestionNumber(a.question_id);
      return n >= r.start && n <= r.end;
    });
    const correct = inRange.filter((a) => a.is_correct === 1).length;
    return {
      label: r.label,
      start: r.start,
      end: r.end,
      attempted: inRange.length,
      correct,
      accuracyPct:
        inRange.length > 0 ? Math.round((correct / inRange.length) * 100) : 0,
    };
  });

  // Confidence stats
  const confLevels: ConfidenceLevel[] = ["sure", "unsure", "guessed"];
  const byConfidence: ConfidenceStat[] = confLevels.map((conf) => {
    const matching = attempts.filter((a) => a.confidence === conf);
    const correct = matching.filter((a) => a.is_correct === 1).length;
    return {
      confidence: conf,
      total: matching.length,
      correct,
      accuracyPct:
        matching.length > 0 ? Math.round((correct / matching.length) * 100) : 0,
    };
  });

  // Mistake tag stats
  const mistakeMap = new Map<MistakeTag, number>();
  for (const a of attempts) {
    if (a.mistake_tag) {
      mistakeMap.set(a.mistake_tag, (mistakeMap.get(a.mistake_tag) ?? 0) + 1);
    }
  }
  const mistakeCounts: MistakeStat[] = Array.from(mistakeMap.entries())
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count);
  const mostCommonMistake = mistakeCounts[0] ?? null;

  // Topic stats
  const byTopic: TopicStat[] = ALL_TOPICS.map((topic) => {
    const topicQuestions = questions.filter((q) => q.topic === topic);
    const topicIds = new Set(topicQuestions.map((q) => q.id));
    const topicAttempts = attempts.filter((a) => topicIds.has(a.question_id));
    const correct = topicAttempts.filter((a) => a.is_correct === 1).length;
    const sureWrongCount = topicAttempts.filter(
      (a) => a.confidence === "sure" && a.is_correct === 0
    ).length;

    return {
      topic,
      label: TOPIC_LABELS[topic],
      totalQuestions: topicQuestions.length,
      attempted: topicAttempts.length,
      correct,
      accuracyPct:
        topicAttempts.length > 0
          ? Math.round((correct / topicAttempts.length) * 100)
          : 0,
      sureWrongCount,
    };
  });

  const studyPlan = buildStudyPlan(byTopic);

  const unsureTopicQuestions = questions
    .filter((q) => q.topic_unsure)
    .map((q) => {
      const pub = toPublicQuestion(q);
      return {
        id: pub.id,
        topic: pub.topic,
        source_page: pub.source_page,
        question_ml: pub.question_ml,
      };
    });

  return {
    totalUsable: questions.length,
    attemptedDistinct: attemptedIds.size,
    totalAttempts,
    correctAttempts,
    accuracyPct,
    wrongBankCount: wrongBankRows.length,
    dueWrongBankCount,
    bookmarksCount,
    continueQuestionId,
    streak: getStreakSummary(db, todayDate, userId),
    sureButWrong,
    byRange,
    byConfidence,
    mistakeCounts,
    mostCommonMistake,
    byTopic,
    studyPlan,
    unsureTopicQuestions,
  };
}

