import type Database from "better-sqlite3";
import { LEGACY_USER_ID } from "./db";
import { getMergedQuestionById } from "./questions";
import { computeNextSrsState } from "./srs";
import { formatLocalDate, isValidLocalDate } from "./streak";
import type {
  ConfidenceLevel,
  ExplanationStatus,
  MistakeTag,
  OptionKey,
} from "./types";

export const VALID_OPTIONS = new Set<OptionKey>(["a", "b", "c", "d"]);
export const VALID_CONFIDENCES = new Set<ConfidenceLevel>([
  "sure",
  "unsure",
  "guessed",
]);
export const VALID_MISTAKE_TAGS = new Set<MistakeTag>([
  "didnt_know",
  "misread",
  "confused_options",
  "careless",
]);

export interface SubmitAnswerInput {
  userId?: string;
  questionId: string;
  selectedOption: OptionKey;
  confidence: ConfidenceLevel;
  mode?: "practice" | "wrong_bank" | "saved" | "exam";
  examId?: string | null;
  timeSpentMs?: number;
  localDate?: string;
  now?: Date;
}

export interface SubmitAnswerResult {
  attemptId: number;
  questionId: string;
  correct: boolean;
  correct_answer: OptionKey;
  explanation_ml: string;
  explanation_status: ExplanationStatus | null;
  source_page: number;
  page_image: string;
  cropped_image_url: string;
  needs_review: boolean;
  review_reason: string;
  wrong_bank_status: {
    inBank: boolean;
    removed: boolean;
    consecutiveCorrect: number;
    intervalDays: number;
    nextReviewAt: string | null;
  };
}

export class AnswerValidationError extends Error {
  status: number;
  constructor(message: string, status: number = 400) {
    super(message);
    this.status = status;
  }
}

export function submitAnswer(
  db: Database.Database,
  input: SubmitAnswerInput
): SubmitAnswerResult {
  const questionId = String(input.questionId ?? "").trim();
  if (!questionId) {
    throw new AnswerValidationError("questionId is required", 400);
  }
  if (!VALID_OPTIONS.has(input.selectedOption)) {
    throw new AnswerValidationError(
      "selectedOption must be one of 'a', 'b', 'c', 'd'",
      400
    );
  }
  const confidence: ConfidenceLevel = VALID_CONFIDENCES.has(input.confidence)
    ? input.confidence
    : "unsure";

  const question = getMergedQuestionById(db, questionId, {
    includeExcluded: false,
  });
  if (!question) {
    throw new AnswerValidationError(
      `Question '${questionId}' not found in usable pool`,
      404
    );
  }

  const userId = input.userId ?? LEGACY_USER_ID;
  const now = input.now ?? new Date();
  const nowIso = now.toISOString();
  const localDate =
    input.localDate && isValidLocalDate(input.localDate)
      ? input.localDate
      : formatLocalDate(now);
  const isCorrect = input.selectedOption === question.correct_answer;
  const mode = input.mode ?? "practice";
  const timeSpentMs = Math.max(0, Math.round(input.timeSpentMs ?? 0));

  const tx = db.transaction(() => {
    const insertAttempt = db
      .prepare(
        `INSERT INTO attempts
          (user_id, question_id, selected_option, is_correct, confidence, mistake_tag, mode, exam_id, time_spent_ms, local_date, created_at)
         VALUES (?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, ?)`
      )
      .run(
        userId,
        questionId,
        input.selectedOption,
        isCorrect ? 1 : 0,
        confidence,
        mode,
        input.examId ?? null,
        timeSpentMs,
        localDate,
        nowIso
      );

    db.prepare(
      `INSERT INTO daily_activity (user_id, local_date, attempts_count)
       VALUES (?, ?, 1)
       ON CONFLICT(user_id, local_date) DO UPDATE SET attempts_count = attempts_count + 1`
    ).run(userId, localDate);

    const existingBank = db
      .prepare(
        `SELECT consecutive_correct, interval_days FROM wrong_bank WHERE user_id = ? AND question_id = ?`
      )
      .get(userId, questionId) as
      | { consecutive_correct: number; interval_days: number }
      | undefined;

    let wrongBankStatus: SubmitAnswerResult["wrong_bank_status"] = {
      inBank: false,
      removed: false,
      consecutiveCorrect: 0,
      intervalDays: 0,
      nextReviewAt: null,
    };

    if (!isCorrect) {
      const next = computeNextSrsState(
        existingBank
          ? {
              consecutiveCorrect: existingBank.consecutive_correct,
              intervalDays: existingBank.interval_days,
            }
          : null,
        false,
        now
      );

      db.prepare(
        `INSERT INTO wrong_bank
          (user_id, question_id, consecutive_correct, interval_days, next_review_at, last_wrong_at, last_mistake_tag, last_selected_option, confused_with_option, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, NULL, ?, ?, ?)
         ON CONFLICT(user_id, question_id) DO UPDATE SET
           consecutive_correct = excluded.consecutive_correct,
           interval_days = excluded.interval_days,
           next_review_at = excluded.next_review_at,
           last_wrong_at = excluded.last_wrong_at,
           last_selected_option = excluded.last_selected_option,
           confused_with_option = excluded.confused_with_option,
           updated_at = excluded.updated_at`
      ).run(
        userId,
        questionId,
        next.consecutiveCorrect,
        next.intervalDays,
        next.nextReviewAt,
        nowIso,
        input.selectedOption,
        question.correct_answer,
        nowIso
      );

      wrongBankStatus = {
        inBank: true,
        removed: false,
        consecutiveCorrect: next.consecutiveCorrect,
        intervalDays: next.intervalDays,
        nextReviewAt: next.nextReviewAt,
      };
    } else if (existingBank) {
      const next = computeNextSrsState(
        {
          consecutiveCorrect: existingBank.consecutive_correct,
          intervalDays: existingBank.interval_days,
        },
        true,
        now
      );

      if (next.removed) {
        db.prepare(
          `DELETE FROM wrong_bank WHERE user_id = ? AND question_id = ?`
        ).run(userId, questionId);
        wrongBankStatus = {
          inBank: false,
          removed: true,
          consecutiveCorrect: next.consecutiveCorrect,
          intervalDays: next.intervalDays,
          nextReviewAt: null,
        };
      } else {
        db.prepare(
          `UPDATE wrong_bank
           SET consecutive_correct = ?, interval_days = ?, next_review_at = ?, updated_at = ?
           WHERE user_id = ? AND question_id = ?`
        ).run(
          next.consecutiveCorrect,
          next.intervalDays,
          next.nextReviewAt,
          nowIso,
          userId,
          questionId
        );
        wrongBankStatus = {
          inBank: true,
          removed: false,
          consecutiveCorrect: next.consecutiveCorrect,
          intervalDays: next.intervalDays,
          nextReviewAt: next.nextReviewAt,
        };
      }
    }

    return {
      attemptId: Number(insertAttempt.lastInsertRowid),
      wrongBankStatus,
    };
  });

  const { attemptId, wrongBankStatus } = tx();

  return {
    attemptId,
    questionId,
    correct: isCorrect,
    correct_answer: question.correct_answer,
    explanation_ml: question.explanation_ml,
    explanation_status: question.explanation_status,
    source_page: question.source_page,
    page_image: question.page_image,
    cropped_image_url: `/api/page-image?questionId=${encodeURIComponent(questionId)}`,
    needs_review: question.needs_review,
    review_reason: question.review_reason,
    wrong_bank_status: wrongBankStatus,
  };
}

export function tagMistake(
  db: Database.Database,
  input: {
    userId?: string;
    attemptId: number;
    questionId: string;
    mistakeTag: MistakeTag;
    confusedWithOption?: OptionKey | null;
  }
): void {
  if (!VALID_MISTAKE_TAGS.has(input.mistakeTag)) {
    throw new AnswerValidationError("Invalid mistakeTag", 400);
  }
  const userId = input.userId ?? LEGACY_USER_ID;
  const nowIso = new Date().toISOString();
  db.prepare(
    `UPDATE attempts SET mistake_tag = ? WHERE id = ? AND user_id = ?`
  ).run(input.mistakeTag, input.attemptId, userId);

  if (
    input.confusedWithOption &&
    VALID_OPTIONS.has(input.confusedWithOption)
  ) {
    db.prepare(
      `UPDATE wrong_bank
       SET last_mistake_tag = ?, confused_with_option = ?, updated_at = ?
       WHERE user_id = ? AND question_id = ?`
    ).run(
      input.mistakeTag,
      input.confusedWithOption,
      nowIso,
      userId,
      input.questionId
    );
  } else {
    db.prepare(
      `UPDATE wrong_bank
       SET last_mistake_tag = ?, updated_at = ?
       WHERE user_id = ? AND question_id = ?`
    ).run(input.mistakeTag, nowIso, userId, input.questionId);
  }
}

