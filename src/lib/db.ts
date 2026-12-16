import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import {
  LEGACY_USER_DISPLAY_NAME,
  LEGACY_USER_EMAIL,
  LEGACY_USER_ID,
} from "./constants";

export { LEGACY_USER_DISPLAY_NAME, LEGACY_USER_EMAIL, LEGACY_USER_ID };

export interface MigrationReport {
  migrated: boolean;
  legacyUserCreated: boolean;
  counts: {
    attempts: number;
    wrong_bank: number;
    bookmarks: number;
    reports: number;
    exams: number;
    daily_activity: number;
    user_settings: number;
  };
}

let singletonDb: Database.Database | null = null;
let lastMigrationReport: MigrationReport | null = null;

export function getDbPath(): string {
  const configured = process.env.SQLITE_DB_PATH;
  if (configured && configured.trim().length > 0) {
    return path.isAbsolute(configured)
      ? configured
      : path.resolve(process.cwd(), configured);
  }
  return path.resolve(process.cwd(), "data/insureques.db");
}

function tableExists(db: Database.Database, tableName: string): boolean {
  const row = db
    .prepare(
      `SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?`
    )
    .get(tableName) as { name: string } | undefined;
  return Boolean(row);
}

function hasColumn(
  db: Database.Database,
  tableName: string,
  columnName: string
): boolean {
  if (!tableExists(db, tableName)) return false;
  const cols = db.prepare(`PRAGMA table_info(${tableName})`).all() as {
    name: string;
  }[];
  return cols.some((c) => c.name === columnName);
}

function ensureLegacyUser(db: Database.Database): boolean {
  const res = db
    .prepare(
      `INSERT OR IGNORE INTO users
        (id, email, display_name, password_hash, created_at, last_login_at)
       VALUES (?, ?, ?, '!disabled!', ?, NULL)`
    )
    .run(
      LEGACY_USER_ID,
      LEGACY_USER_EMAIL,
      LEGACY_USER_DISPLAY_NAME,
      new Date().toISOString()
    );
  return res.changes > 0;
}

function countTableRows(db: Database.Database, tableName: string): number {
  const row = db
    .prepare(`SELECT COUNT(*) as c FROM ${tableName}`)
    .get() as { c: number };
  return row.c;
}

export function initializeSchema(db: Database.Database): MigrationReport {
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL,
      last_login_at TEXT
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      user_agent TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
    CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);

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
  `);

  const legacyUserCreated = ensureLegacyUser(db);

  const report: MigrationReport = {
    migrated: false,
    legacyUserCreated,
    counts: {
      attempts: 0,
      wrong_bank: 0,
      bookmarks: 0,
      reports: 0,
      exams: 0,
      daily_activity: 0,
      user_settings: 0,
    },
  };

  const needsMigration =
    (tableExists(db, "attempts") && !hasColumn(db, "attempts", "user_id")) ||
    (tableExists(db, "wrong_bank") && !hasColumn(db, "wrong_bank", "user_id")) ||
    (tableExists(db, "bookmarks") && !hasColumn(db, "bookmarks", "user_id")) ||
    (tableExists(db, "reports") && !hasColumn(db, "reports", "user_id")) ||
    (tableExists(db, "exams") && !hasColumn(db, "exams", "user_id")) ||
    (tableExists(db, "daily_activity") &&
      !hasColumn(db, "daily_activity", "user_id")) ||
    (tableExists(db, "user_settings") &&
      !hasColumn(db, "user_settings", "user_id"));

  if (needsMigration) {
    report.migrated = true;
    db.pragma("foreign_keys = OFF");
    try {
      const migrateTx = db.transaction(() => {
        if (
          tableExists(db, "attempts") &&
          !hasColumn(db, "attempts", "user_id")
        ) {
          report.counts.attempts = countTableRows(db, "attempts");
          db.exec(`
            CREATE TABLE attempts_new (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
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
            INSERT INTO attempts_new
              (id, user_id, question_id, selected_option, is_correct, confidence, mistake_tag, mode, exam_id, time_spent_ms, local_date, created_at)
            SELECT
              id, '${LEGACY_USER_ID}', question_id, selected_option, is_correct, confidence, mistake_tag, mode, exam_id, time_spent_ms, local_date, created_at
            FROM attempts;
            DROP TABLE attempts;
            ALTER TABLE attempts_new RENAME TO attempts;
          `);
        }

        if (
          tableExists(db, "wrong_bank") &&
          !hasColumn(db, "wrong_bank", "user_id")
        ) {
          report.counts.wrong_bank = countTableRows(db, "wrong_bank");
          db.exec(`
            CREATE TABLE wrong_bank_new (
              user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
              question_id TEXT NOT NULL,
              consecutive_correct INTEGER NOT NULL DEFAULT 0,
              interval_days INTEGER NOT NULL DEFAULT 1,
              next_review_at TEXT NOT NULL,
              last_wrong_at TEXT NOT NULL,
              last_mistake_tag TEXT,
              last_selected_option TEXT,
              confused_with_option TEXT,
              updated_at TEXT NOT NULL,
              PRIMARY KEY (user_id, question_id)
            );
            INSERT INTO wrong_bank_new
              (user_id, question_id, consecutive_correct, interval_days, next_review_at, last_wrong_at, last_mistake_tag, last_selected_option, confused_with_option, updated_at)
            SELECT
              '${LEGACY_USER_ID}', question_id, consecutive_correct, interval_days, next_review_at, last_wrong_at, last_mistake_tag, last_selected_option, confused_with_option, updated_at
            FROM wrong_bank;
            DROP TABLE wrong_bank;
            ALTER TABLE wrong_bank_new RENAME TO wrong_bank;
          `);
        }

        if (
          tableExists(db, "bookmarks") &&
          !hasColumn(db, "bookmarks", "user_id")
        ) {
          report.counts.bookmarks = countTableRows(db, "bookmarks");
          db.exec(`
            CREATE TABLE bookmarks_new (
              user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
              question_id TEXT NOT NULL,
              created_at TEXT NOT NULL,
              PRIMARY KEY (user_id, question_id)
            );
            INSERT INTO bookmarks_new (user_id, question_id, created_at)
            SELECT '${LEGACY_USER_ID}', question_id, created_at FROM bookmarks;
            DROP TABLE bookmarks;
            ALTER TABLE bookmarks_new RENAME TO bookmarks;
          `);
        }

        if (
          tableExists(db, "reports") &&
          !hasColumn(db, "reports", "user_id")
        ) {
          report.counts.reports = countTableRows(db, "reports");
          db.exec(`
            CREATE TABLE reports_new (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
              question_id TEXT NOT NULL,
              note TEXT NOT NULL,
              status TEXT NOT NULL DEFAULT 'open',
              created_at TEXT NOT NULL,
              resolved_at TEXT
            );
            INSERT INTO reports_new
              (id, user_id, question_id, note, status, created_at, resolved_at)
            SELECT
              id, '${LEGACY_USER_ID}', question_id, note, status, created_at, resolved_at
            FROM reports;
            DROP TABLE reports;
            ALTER TABLE reports_new RENAME TO reports;
          `);
        }

        if (tableExists(db, "exams") && !hasColumn(db, "exams", "user_id")) {
          report.counts.exams = countTableRows(db, "exams");
          db.exec(`
            CREATE TABLE exams_new (
              id TEXT PRIMARY KEY,
              user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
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
            INSERT INTO exams_new
              (id, user_id, question_ids_json, question_count, time_limit_minutes, topic_filter, started_at, submitted_at, score, total, answers_json, elapsed_seconds)
            SELECT
              id, '${LEGACY_USER_ID}', question_ids_json, question_count, time_limit_minutes, topic_filter, started_at, submitted_at, score, total, answers_json, elapsed_seconds
            FROM exams;
            DROP TABLE exams;
            ALTER TABLE exams_new RENAME TO exams;
          `);
        }

        if (
          tableExists(db, "daily_activity") &&
          !hasColumn(db, "daily_activity", "user_id")
        ) {
          report.counts.daily_activity = countTableRows(db, "daily_activity");
          db.exec(`
            CREATE TABLE daily_activity_new (
              user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
              local_date TEXT NOT NULL,
              attempts_count INTEGER NOT NULL DEFAULT 0,
              PRIMARY KEY (user_id, local_date)
            );
            INSERT INTO daily_activity_new (user_id, local_date, attempts_count)
            SELECT '${LEGACY_USER_ID}', local_date, attempts_count FROM daily_activity;
            DROP TABLE daily_activity;
            ALTER TABLE daily_activity_new RENAME TO daily_activity;
          `);
        }

        if (
          tableExists(db, "user_settings") &&
          !hasColumn(db, "user_settings", "user_id")
        ) {
          report.counts.user_settings = countTableRows(db, "user_settings");
          db.exec(`
            CREATE TABLE user_settings_new (
              user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
              key TEXT NOT NULL,
              value TEXT NOT NULL,
              PRIMARY KEY (user_id, key)
            );
            INSERT INTO user_settings_new (user_id, key, value)
            SELECT '${LEGACY_USER_ID}', key, value FROM user_settings;
            DROP TABLE user_settings;
            ALTER TABLE user_settings_new RENAME TO user_settings;
          `);
        }
      });
      migrateTx();
    } finally {
      db.pragma("foreign_keys = ON");
    }
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS attempts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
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

    CREATE INDEX IF NOT EXISTS idx_attempts_user_id ON attempts(user_id);
    CREATE INDEX IF NOT EXISTS idx_attempts_question_id ON attempts(question_id);
    CREATE INDEX IF NOT EXISTS idx_attempts_local_date ON attempts(local_date);
    CREATE INDEX IF NOT EXISTS idx_attempts_exam_id ON attempts(exam_id);

    CREATE TABLE IF NOT EXISTS wrong_bank (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      question_id TEXT NOT NULL,
      consecutive_correct INTEGER NOT NULL DEFAULT 0,
      interval_days INTEGER NOT NULL DEFAULT 1,
      next_review_at TEXT NOT NULL,
      last_wrong_at TEXT NOT NULL,
      last_mistake_tag TEXT,
      last_selected_option TEXT,
      confused_with_option TEXT,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (user_id, question_id)
    );

    CREATE TABLE IF NOT EXISTS reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      question_id TEXT NOT NULL,
      note TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open',
      created_at TEXT NOT NULL,
      resolved_at TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_reports_user_id ON reports(user_id);
    CREATE INDEX IF NOT EXISTS idx_reports_status ON reports(status);

    CREATE TABLE IF NOT EXISTS bookmarks (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      question_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      PRIMARY KEY (user_id, question_id)
    );

    CREATE TABLE IF NOT EXISTS exams (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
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

    CREATE INDEX IF NOT EXISTS idx_exams_user_id ON exams(user_id);

    CREATE TABLE IF NOT EXISTS user_settings (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      key TEXT NOT NULL,
      value TEXT NOT NULL,
      PRIMARY KEY (user_id, key)
    );

    CREATE TABLE IF NOT EXISTS daily_activity (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      local_date TEXT NOT NULL,
      attempts_count INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (user_id, local_date)
    );
  `);

  db.prepare(
    `INSERT OR IGNORE INTO user_settings (user_id, key, value) VALUES (?, 'daily_goal', '10')`
  ).run(LEGACY_USER_ID);

  lastMigrationReport = report;
  return report;
}

export function getLastMigrationReport(): MigrationReport | null {
  return lastMigrationReport;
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
  lastMigrationReport = null;
}
