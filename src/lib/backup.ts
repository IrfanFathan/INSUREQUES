import type Database from "better-sqlite3";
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
  db: Database.Database
): ProgressBackupPayload {
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    settings: db
      .prepare(`SELECT key, value FROM user_settings`)
      .all() as ProgressBackupPayload["settings"],
    dailyActivity: db
      .prepare(`SELECT local_date, attempts_count FROM daily_activity`)
      .all() as ProgressBackupPayload["dailyActivity"],
    bookmarks: db
      .prepare(`SELECT question_id, created_at FROM bookmarks`)
      .all() as ProgressBackupPayload["bookmarks"],
    wrongBank: db
      .prepare(
        `SELECT question_id, consecutive_correct, interval_days, next_review_at,
                last_wrong_at, last_mistake_tag, last_selected_option,
                confused_with_option, updated_at
         FROM wrong_bank`
      )
      .all() as ProgressBackupPayload["wrongBank"],
    attempts: db
      .prepare(
        `SELECT question_id, selected_option, is_correct, confidence, mistake_tag,
                mode, exam_id, time_spent_ms, local_date, created_at
         FROM attempts`
      )
      .all() as ProgressBackupPayload["attempts"],
    exams: db
      .prepare(
        `SELECT id, question_ids_json, question_count, time_limit_minutes,
                topic_filter, started_at, submitted_at, score, total,
                answers_json, elapsed_seconds
         FROM exams`
      )
      .all() as ProgressBackupPayload["exams"],
  };
}

export function importProgressBackup(
  db: Database.Database,
  payload: unknown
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
    db.prepare(`DELETE FROM attempts`).run();
    db.prepare(`DELETE FROM wrong_bank`).run();
    db.prepare(`DELETE FROM bookmarks`).run();
    db.prepare(`DELETE FROM daily_activity`).run();
    db.prepare(`DELETE FROM exams`).run();

    if (settings.length > 0) {
      const stmt = db.prepare(
        `INSERT INTO user_settings (key, value) VALUES (?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value`
      );
      for (const s of settings) {
        stmt.run(String(s.key), String(s.value));
      }
    }

    if (dailyActivity.length > 0) {
      const stmt = db.prepare(
        `INSERT INTO daily_activity (local_date, attempts_count) VALUES (?, ?)`
      );
      for (const d of dailyActivity) {
        stmt.run(String(d.local_date), Number(d.attempts_count || 0));
      }
    }

    const insertBookmark = db.prepare(
      `INSERT INTO bookmarks (question_id, created_at) VALUES (?, ?)`
    );
    for (const b of bookmarks) {
      insertBookmark.run(b.question_id, b.created_at);
    }

    const insertWrong = db.prepare(
      `INSERT INTO wrong_bank
        (question_id, consecutive_correct, interval_days, next_review_at,
         last_wrong_at, last_mistake_tag, last_selected_option,
         confused_with_option, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const w of wrongBank) {
      insertWrong.run(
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
        (question_id, selected_option, is_correct, confidence, mistake_tag,
         mode, exam_id, time_spent_ms, local_date, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const a of attempts) {
      insertAttempt.run(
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
      const insertExam = db.prepare(
        `INSERT INTO exams
          (id, question_ids_json, question_count, time_limit_minutes,
           topic_filter, started_at, submitted_at, score, total,
           answers_json, elapsed_seconds)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const ex of exams) {
        insertExam.run(
          ex.id,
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

