import crypto from "node:crypto";
import type Database from "better-sqlite3";
import { LEGACY_USER_ID } from "./db";
import { getAllQuestionIdsSet } from "./questions";

export interface ProgressBackupPayload {
  version: number;
  exportedAt: string;
  settings: { key: string; value: string }[];
  dailyActivity: { local_date: string; attempts_count: number }[];
  bookmarks: { question_id: string; created_at: string }[];
  wrongBank: {
    question_id: string;
    consecutive_correct: number;
    interval_days: number;
    next_review_at: string;
    last_wrong_at: string;
    last_mistake_tag: string | null;
    last_selected_option: string | null;
    confused_with_option: string | null;
    updated_at: string;
  }[];
  attempts: {
    question_id: string;
    selected_option: string;
    is_correct: number;
    confidence: string;
    mistake_tag: string | null;
    mode: string;
    exam_id: string | null;
    time_spent_ms: number;
    local_date: string;
    created_at: string;
  }[];
  exams: {
    id: string;
    question_ids_json: string;
    question_count: number;
    time_limit_minutes: number;
    topic_filter: string | null;
    started_at: string;
    submitted_at: string | null;
    score: number | null;
    total: number | null;
    answers_json: string | null;
    elapsed_seconds: number | null;
  }[];
}

export class BackupValidationError extends Error {
  status: number;
  constructor(message: string, status: number = 400) {
    super(message);
    this.status = status;
  }
}

export function exportProgressBackup(
  db: Database.Database,
  userId: string = LEGACY_USER_ID
): ProgressBackupPayload {
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    settings: db
      .prepare(`SELECT key, value FROM user_settings WHERE user_id = ?`)
      .all(userId) as ProgressBackupPayload["settings"],
    dailyActivity: db
      .prepare(
        `SELECT local_date, attempts_count FROM daily_activity WHERE user_id = ?`
      )
      .all(userId) as ProgressBackupPayload["dailyActivity"],
    bookmarks: db
      .prepare(`SELECT question_id, created_at FROM bookmarks WHERE user_id = ?`)
      .all(userId) as ProgressBackupPayload["bookmarks"],
    wrongBank: db
      .prepare(
        `SELECT question_id, consecutive_correct, interval_days, next_review_at,
                last_wrong_at, last_mistake_tag, last_selected_option,
                confused_with_option, updated_at
         FROM wrong_bank
         WHERE user_id = ?`
      )
      .all(userId) as ProgressBackupPayload["wrongBank"],
    attempts: db
      .prepare(
        `SELECT question_id, selected_option, is_correct, confidence, mistake_tag,
                mode, exam_id, time_spent_ms, local_date, created_at
         FROM attempts
         WHERE user_id = ?`
      )
      .all(userId) as ProgressBackupPayload["attempts"],
    exams: db
      .prepare(
        `SELECT id, question_ids_json, question_count, time_limit_minutes,
                topic_filter, started_at, submitted_at, score, total,
                answers_json, elapsed_seconds
         FROM exams
         WHERE user_id = ?`
      )
      .all(userId) as ProgressBackupPayload["exams"],
  };
}

export function importProgressBackup(
  db: Database.Database,
  payload: unknown,
  userId: string = LEGACY_USER_ID
): {
  importedAttempts: number;
  importedWrongBank: number;
  importedBookmarks: number;
} {
  if (!payload || typeof payload !== "object") {
    throw new BackupValidationError("Backup payload must be a JSON object");
  }

  const data = payload as Partial<ProgressBackupPayload>;
  if (
    !Array.isArray(data.attempts) ||
    !Array.isArray(data.wrongBank) ||
    !Array.isArray(data.bookmarks)
  ) {
    throw new BackupValidationError(
      "Backup must include attempts, wrongBank, and bookmarks arrays"
    );
  }

  const attempts = data.attempts;
  const wrongBank = data.wrongBank;
  const bookmarks = data.bookmarks;
  const settings = Array.isArray(data.settings) ? data.settings : [];
  const dailyActivity = Array.isArray(data.dailyActivity) ? data.dailyActivity : [];
  const exams = Array.isArray(data.exams) ? data.exams : [];

  const validIds = getAllQuestionIdsSet();

  for (const a of attempts) {
    if (!a || !validIds.has(String(a.question_id ?? ""))) {
      throw new BackupValidationError(
        `Unknown question ID in attempts: '${String(a?.question_id ?? "")}'`
      );
    }
  }
  for (const w of wrongBank) {
    if (!w || !validIds.has(String(w.question_id ?? ""))) {
      throw new BackupValidationError(
        `Unknown question ID in wrongBank: '${String(w?.question_id ?? "")}'`
      );
    }
  }
  for (const b of bookmarks) {
    if (!b || !validIds.has(String(b.question_id ?? ""))) {
      throw new BackupValidationError(
        `Unknown question ID in bookmarks: '${String(b?.question_id ?? "")}'`
      );
    }
  }
  for (const ex of exams) {
    let qids: unknown;
    try {
      qids = JSON.parse(ex.question_ids_json);
    } catch {
      throw new BackupValidationError("Invalid exam question_ids_json");
    }
    if (!Array.isArray(qids) || qids.some((id) => !validIds.has(String(id)))) {
      throw new BackupValidationError("Unknown question ID in exam record");
    }
  }

  const tx = db.transaction(() => {
    db.prepare(`DELETE FROM attempts WHERE user_id = ?`).run(userId);
    db.prepare(`DELETE FROM wrong_bank WHERE user_id = ?`).run(userId);
    db.prepare(`DELETE FROM bookmarks WHERE user_id = ?`).run(userId);
    db.prepare(`DELETE FROM daily_activity WHERE user_id = ?`).run(userId);
    db.prepare(`DELETE FROM exams WHERE user_id = ?`).run(userId);

    if (settings.length > 0) {
      const stmt = db.prepare(
        `INSERT INTO user_settings (user_id, key, value) VALUES (?, ?, ?)
         ON CONFLICT(user_id, key) DO UPDATE SET value = excluded.value`
      );
      for (const s of settings) {
        stmt.run(userId, String(s.key), String(s.value));
      }
    }

    if (dailyActivity.length > 0) {
      const stmt = db.prepare(
        `INSERT INTO daily_activity (user_id, local_date, attempts_count) VALUES (?, ?, ?)`
      );
      for (const d of dailyActivity) {
        stmt.run(userId, String(d.local_date), Number(d.attempts_count || 0));
      }
    }

    const insertBookmark = db.prepare(
      `INSERT INTO bookmarks (user_id, question_id, created_at) VALUES (?, ?, ?)`
    );
    for (const b of bookmarks) {
      insertBookmark.run(userId, b.question_id, b.created_at);
    }

    const insertWrong = db.prepare(
      `INSERT INTO wrong_bank
        (user_id, question_id, consecutive_correct, interval_days, next_review_at,
         last_wrong_at, last_mistake_tag, last_selected_option,
         confused_with_option, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const w of wrongBank) {
      insertWrong.run(
        userId,
        w.question_id,
        w.consecutive_correct,
        w.interval_days,
        w.next_review_at,
        w.last_wrong_at,
        w.last_mistake_tag,
        w.last_selected_option,
        w.confused_with_option,
        w.updated_at
      );
    }

    const insertAttempt = db.prepare(
      `INSERT INTO attempts
        (user_id, question_id, selected_option, is_correct, confidence, mistake_tag,
         mode, exam_id, time_spent_ms, local_date, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const a of attempts) {
      insertAttempt.run(
        userId,
        a.question_id,
        a.selected_option,
        a.is_correct,
        a.confidence,
        a.mistake_tag,
        a.mode,
        a.exam_id,
        a.time_spent_ms ?? 0,
        a.local_date,
        a.created_at
      );
    }

    if (exams.length > 0) {
      const checkExamOwner = db.prepare(
        `SELECT user_id FROM exams WHERE id = ?`
      );
      const insertExam = db.prepare(
        `INSERT INTO exams
          (id, user_id, question_ids_json, question_count, time_limit_minutes,
           topic_filter, started_at, submitted_at, score, total,
           answers_json, elapsed_seconds)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const ex of exams) {
        const collision = checkExamOwner.get(ex.id) as
          | { user_id: string }
          | undefined;
        const examId = collision
          ? `exam-${crypto.randomUUID().slice(0, 8)}`
          : ex.id;
        insertExam.run(
          examId,
          userId,
          ex.question_ids_json,
          ex.question_count,
          ex.time_limit_minutes,
          ex.topic_filter,
          ex.started_at,
          ex.submitted_at,
          ex.score,
          ex.total,
          ex.answers_json,
          ex.elapsed_seconds
        );
      }
    }
  });

  tx();

  return {
    importedAttempts: attempts.length,
    importedWrongBank: wrongBank.length,
    importedBookmarks: bookmarks.length,
  };
}

