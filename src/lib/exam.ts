import crypto from "node:crypto";
import type Database from "better-sqlite3";
import { submitAnswer } from "./answers";
import { LEGACY_USER_ID } from "./db";
import { getMergedQuestions, toPublicQuestion } from "./questions";
import { filterQuestions } from "./search";
import { formatLocalDate, isValidLocalDate } from "./streak";
import type { ConfidenceLevel, OptionKey, PublicQuestion, TopicId } from "./types";

export const ALLOWED_EXAM_COUNTS = new Set([25, 50, 100]);

export interface ExamRecord {
  id: string;
  questionIds: string[];
  questionCount: number;
  timeLimitMinutes: number;
  topicFilter: string;
  startedAt: string;
  submittedAt: string | null;
  score: number | null;
  total: number | null;
  elapsedSeconds: number | null;
}

function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function createExam(
  db: Database.Database,
  input: {
    userId?: string;
    questionCount: number;
    timeLimitMinutes: number;
    topic?: TopicId | "all";
  }
): { exam: ExamRecord; questions: PublicQuestion[] } {
  const userId = input.userId ?? LEGACY_USER_ID;
  const count = ALLOWED_EXAM_COUNTS.has(input.questionCount)
    ? input.questionCount
    : 25;
  const timeLimitMinutes = Math.max(
    5,
    Math.min(240, Math.round(input.timeLimitMinutes || count))
  );
  const topicFilter = input.topic ?? "all";

  const usable = getMergedQuestions(db, { includeExcluded: false });
  let pool = filterQuestions(usable, {
    topic: topicFilter,
  });
  // If topic pool has fewer questions than requested count, fill remainder from full usable pool
  if (pool.length < count) {
    const chosenIds = new Set(pool.map((q) => q.id));
    const extras = shuffle(usable.filter((q) => !chosenIds.has(q.id)));
    pool = [...pool, ...extras];
  }

  const selected = shuffle(pool).slice(0, count);
  const questionIds = selected.map((q) => q.id);
  const id = `exam-${crypto.randomUUID().slice(0, 8)}`;
  const startedAt = new Date().toISOString();

  db.prepare(
    `INSERT INTO exams
      (id, user_id, question_ids_json, question_count, time_limit_minutes, topic_filter, started_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    userId,
    JSON.stringify(questionIds),
    questionIds.length,
    timeLimitMinutes,
    topicFilter,
    startedAt
  );

  return {
    exam: {
      id,
      questionIds,
      questionCount: questionIds.length,
      timeLimitMinutes,
      topicFilter,
      startedAt,
      submittedAt: null,
      score: null,
      total: null,
      elapsedSeconds: null,
    },
    questions: selected.map((q) => toPublicQuestion(q)),
  };
}

export function getExamPublic(
  db: Database.Database,
  examId: string,
  userId: string = LEGACY_USER_ID
): { exam: ExamRecord; questions: PublicQuestion[] } | null {
  const row = db
    .prepare(`SELECT * FROM exams WHERE id = ? AND user_id = ?`)
    .get(examId, userId) as
    | {
        id: string;
        question_ids_json: string;
        question_count: number;
        time_limit_minutes: number;
        topic_filter: string | null;
        started_at: string;
        submitted_at: string | null;
        score: number | null;
        total: number | null;
        elapsed_seconds: number | null;
      }
    | undefined;
  if (!row) return null;

  const questionIds = JSON.parse(row.question_ids_json) as string[];
  const usable = getMergedQuestions(db, { includeExcluded: false });
  const qMap = new Map(usable.map((q) => [q.id, q]));

  const questions: PublicQuestion[] = [];
  for (const qid of questionIds) {
    const q = qMap.get(qid);
    if (q) {
      questions.push(toPublicQuestion(q));
    }
  }

  return {
    exam: {
      id: row.id,
      questionIds,
      questionCount: row.question_count,
      timeLimitMinutes: row.time_limit_minutes,
      topicFilter: row.topic_filter ?? "all",
      startedAt: row.started_at,
      submittedAt: row.submitted_at,
      score: row.score,
      total: row.total,
      elapsedSeconds: row.elapsed_seconds,
    },
    questions,
  };
}

export interface ExamWrongDetail {
  questionId: string;
  sourcePage: number;
  questionMl: string;
  options: Record<OptionKey, string>;
  selectedOption: OptionKey | null;
  correctOption: OptionKey;
  explanationMl: string;
}

export interface ExamSubmitResult {
  examId: string;
  score: number;
  total: number;
  accuracyPct: number;
  elapsedSeconds: number;
  secondsPerQuestion: number;
  wrongQuestions: ExamWrongDetail[];
}

export function submitExam(
  db: Database.Database,
  input: {
    userId?: string;
    examId: string;
    answers: Record<string, OptionKey | null>;
    confidences?: Record<string, ConfidenceLevel>;
    elapsedSeconds: number;
    localDate?: string;
  }
): ExamSubmitResult {
  const userId = input.userId ?? LEGACY_USER_ID;
  const existing = db
    .prepare(`SELECT * FROM exams WHERE id = ? AND user_id = ?`)
    .get(input.examId, userId) as
    | { id: string; question_ids_json: string; submitted_at: string | null }
    | undefined;
  if (!existing) {
    throw new Error(`Exam '${input.examId}' not found`);
  }

  const questionIds = JSON.parse(existing.question_ids_json) as string[];
  const usable = getMergedQuestions(db, { includeExcluded: false });
  const qMap = new Map(usable.map((q) => [q.id, q]));
  const localDate =
    input.localDate && isValidLocalDate(input.localDate)
      ? input.localDate
      : formatLocalDate();

  let score = 0;
  const wrongQuestions: ExamWrongDetail[] = [];

  for (const qid of questionIds) {
    const q = qMap.get(qid);
    if (!q) continue;
    const chosen = input.answers[qid] ?? null;
    const confidence = input.confidences?.[qid] ?? "unsure";

    if (chosen && ["a", "b", "c", "d"].includes(chosen)) {
      const res = submitAnswer(db, {
        userId,
        questionId: qid,
        selectedOption: chosen,
        confidence,
        mode: "exam",
        examId: input.examId,
        localDate,
      });
      if (res.correct) {
        score += 1;
      } else {
        wrongQuestions.push({
          questionId: qid,
          sourcePage: q.source_page,
          questionMl: q.question_ml,
          options: q.options,
          selectedOption: chosen,
          correctOption: q.correct_answer,
          explanationMl: q.explanation_ml,
        });
      }
    } else {
      wrongQuestions.push({
        questionId: qid,
        sourcePage: q.source_page,
        questionMl: q.question_ml,
        options: q.options,
        selectedOption: null,
        correctOption: q.correct_answer,
        explanationMl: q.explanation_ml,
      });
    }
  }

  const total = questionIds.length;
  const elapsedSeconds = Math.max(1, Math.round(input.elapsedSeconds || 1));
  const secondsPerQuestion =
    total > 0 ? Math.round((elapsedSeconds / total) * 10) / 10 : 0;
  const submittedAt = new Date().toISOString();

  db.prepare(
    `UPDATE exams
     SET submitted_at = ?, score = ?, total = ?, answers_json = ?, elapsed_seconds = ?
     WHERE id = ? AND user_id = ?`
  ).run(
    submittedAt,
    score,
    total,
    JSON.stringify(input.answers),
    elapsedSeconds,
    input.examId,
    userId
  );

  return {
    examId: input.examId,
    score,
    total,
    accuracyPct: total > 0 ? Math.round((score / total) * 100) : 0,
    elapsedSeconds,
    secondsPerQuestion,
    wrongQuestions,
  };
}

