import type Database from "better-sqlite3";
import { LEGACY_USER_ID } from "./constants";

export function formatLocalDate(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function isValidLocalDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export function previousDateString(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() - 1);
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

export interface StreakSummary {
  todayDate: string;
  todayCount: number;
  dailyGoal: number;
  currentStreak: number;
  longestStreak: number;
  goalMetToday: boolean;
}

export function computeStreaksFromActiveDates(
  activeDates: string[],
  todayDate: string
): { currentStreak: number; longestStreak: number } {
  const activeSet = new Set(activeDates.filter(isValidLocalDate));
  if (activeSet.size === 0) {
    return { currentStreak: 0, longestStreak: 0 };
  }

  // Compute longest streak across all sorted unique active dates
  const sorted = Array.from(activeSet).sort();
  let longestStreak = 0;
  let run = 0;
  let prev: string | null = null;
  for (const d of sorted) {
    if (prev && previousDateString(d) === prev) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > longestStreak) {
      longestStreak = run;
    }
    prev = d;
  }

  // Compute current streak anchored at today or yesterday:
  // If learner answered today, count backwards from today.
  // If learner hasn't answered yet today, streak is still alive if they answered yesterday.
  // If neither today nor yesterday has activity, a day was missed -> currentStreak = 0.
  let anchor: string | null = null;
  const yesterday = previousDateString(todayDate);
  if (activeSet.has(todayDate)) {
    anchor = todayDate;
  } else if (activeSet.has(yesterday)) {
    anchor = yesterday;
  }

  let currentStreak = 0;
  while (anchor && activeSet.has(anchor)) {
    currentStreak += 1;
    anchor = previousDateString(anchor);
  }

  return { currentStreak, longestStreak };
}

export function getStreakSummary(
  db: Database.Database,
  todayDate: string = formatLocalDate(),
  userId: string = LEGACY_USER_ID
): StreakSummary {
  const goalRow = db
    .prepare(
      `SELECT value FROM user_settings WHERE user_id = ? AND key = 'daily_goal'`
    )
    .get(userId) as { value: string } | undefined;
  const dailyGoal = Math.max(1, Number.parseInt(goalRow?.value ?? "10", 10) || 10);

  const todayRow = db
    .prepare(
      `SELECT attempts_count FROM daily_activity WHERE user_id = ? AND local_date = ?`
    )
    .get(userId, todayDate) as { attempts_count: number } | undefined;
  const todayCount = todayRow?.attempts_count ?? 0;

  const activeRows = db
    .prepare(
      `SELECT local_date FROM daily_activity WHERE user_id = ? AND attempts_count > 0`
    )
    .all(userId) as { local_date: string }[];

  const { currentStreak, longestStreak } = computeStreaksFromActiveDates(
    activeRows.map((r) => r.local_date),
    todayDate
  );

  return {
    todayDate,
    todayCount,
    dailyGoal,
    currentStreak,
    longestStreak,
    goalMetToday: todayCount >= dailyGoal,
  };
}

