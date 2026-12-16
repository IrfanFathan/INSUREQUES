import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";

let singletonDb: Database.Database | null = null;

export function getDbPath(): string {
  const configured = process.env.SQLITE_DB_PATH;
  if (configured && configured.trim().length > 0) {
    return path.isAbsolute(configured)
      ? configured
      : path.resolve(process.cwd(), configured);
  }
  return path.resolve(process.cwd(), "data/insureques.db");
}

export function initializeSchema(db: Database.Database): void {
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");

  db.exec(`
    CREATE TABLE IF NOT EXISTS attempts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      question_id TEXT NOT NULL,
      selected_option TEXT NOT NULL,
      is_correct INTEGER NOT NULL,
      confidence TEXT NOT NULL,
      mistake_tag TEXT,
      mode TEXT NOT NULL DEFAULT 'practice',
      exam_id TEXT,
      time_spent_ms INTEGER DEFAULT 0,
      local_date TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_attempts_question_id ON attempts(question_id);
    CREATE INDEX IF NOT EXISTS idx_attempts_local_date ON attempts(local_date);
    CREATE INDEX IF NOT EXISTS idx_attempts_exam_id ON attempts(exam_id);

    CREATE TABLE IF NOT EXISTS wrong_bank (
      question_id TEXT PRIMARY KEY,
      consecutive_correct INTEGER NOT NULL DEFAULT 0,
      interval_days INTEGER NOT NULL DEFAULT 1,
      next_review_at TEXT NOT NULL,
      last_wrong_at TEXT NOT NULL,
      last_mistake_tag TEXT,
      last_selected_option TEXT,
      confused_with_option TEXT,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      question_id TEXT NOT NULL,
      note TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open',
      created_at TEXT NOT NULL,
      resolved_at TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_reports_status ON reports(status);

    CREATE TABLE IF NOT EXISTS question_overrides (
      question_id TEXT PRIMARY KEY,
      question_ml TEXT,
      option_a TEXT,
      option_b TEXT,
      option_c TEXT,
      option_d TEXT,
      explanation_ml TEXT,
      explanation_status TEXT,
      needs_review INTEGER,
      review_reason TEXT,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS topic_overrides (
      question_id TEXT PRIMARY KEY,
      topic TEXT NOT NULL,
      unsure INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS bookmarks (
      question_id TEXT PRIMARY KEY,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS exams (
      id TEXT PRIMARY KEY,
      question_ids_json TEXT NOT NULL,
      question_count INTEGER NOT NULL,
      time_limit_minutes INTEGER NOT NULL,
      topic_filter TEXT,
      started_at TEXT NOT NULL,
      submitted_at TEXT,
      score INTEGER,
      total INTEGER,
      answers_json TEXT,
      elapsed_seconds INTEGER
    );

    CREATE TABLE IF NOT EXISTS user_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS daily_activity (
      local_date TEXT PRIMARY KEY,
      attempts_count INTEGER NOT NULL DEFAULT 0
    );
  `);

  db.prepare(
    `INSERT OR IGNORE INTO user_settings (key, value) VALUES ('daily_goal', '10')`
  ).run();
}

export function createDb(dbPath: string): Database.Database {
  if (dbPath !== ":memory:") {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const db = new Database(dbPath);
  initializeSchema(db);
  return db;
}

export function getDb(): Database.Database {
  if (!singletonDb) {
    singletonDb = createDb(getDbPath());
  }
  return singletonDb;
}

export function resetDbForTests(): void {
  if (singletonDb) {
    singletonDb.close();
    singletonDb = null;
  }
}

