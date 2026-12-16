# Investigation: Today's Progress (`16`) vs Attempted (`14`)

**Status:** Diagnosis only (no code modified)  
**Database inspected:** `data/insureques.db`

---

## 1. Root Cause Summary

`Today's Progress` (`16`) and `Attempted` (`14 / 278`) measure **different things**:

1. **`daily_activity.attempts_count` (`16`)** counts **total answer submissions** on that date (`attempts` row inserts, including repeated attempts/reviews of the same question).
2. **Home `"Attempted"` (`14 / 278`)** renders `report.attemptedDistinct`, which counts **`DISTINCT question_id`** across `attempts` (`attemptedIds.size`), while `report.totalAttempts` (`16` = `attempts.length`) is returned by `getProgressReport()` but not displayed on Home or Progress.

Because two questions (`Q001` and `Q004`) were submitted twice on `2026-12-16`, `daily_activity.attempts_count` and `COUNT(*) FROM attempts` are both **`16`**, while `COUNT(DISTINCT question_id) FROM attempts` is **`14`**.

*(Note: `16` today vs `14` distinct attempted is therefore a metric-definition mismatch between "submissions today" and "unique questions covered", rather than an orphan write to `daily_activity`. Secondary drift risks in `backup.ts` and `exam.ts` are also noted below.)*

---

## 2. All Code Paths Writing to `daily_activity`

1. **`src/lib/answers.ts` — `submitAnswer()` (lines 103–126):**
   - Runs inside `db.transaction(...)`:
     - Inserts 1 row into `attempts` (lines 104–120).
     - Unconditionally increments `daily_activity.attempts_count` by `+ 1` for `localDate` (`INSERT INTO daily_activity (local_date, attempts_count) VALUES (?, 1) ON CONFLICT(local_date) DO UPDATE SET attempts_count = attempts_count + 1`, lines 122–126).
   - Callers of `submitAnswer()`:
     - `POST /api/answer` (`src/app/api/answer/route.ts`, lines 9–17) — Practice and Wrong-Bank review submissions (`mode: "practice"` or `"wrong_bank"`).
     - `submitExam()` in `src/lib/exam.ts` (lines 204–211), called by `POST /api/exams/[id]/submit` (`src/app/api/exams/[id]/submit/route.ts`, lines 13–19) — loops over answered exam questions and invokes `submitAnswer(..., { mode: "exam" })`.

2. **`src/lib/backup.ts` — `importProgressBackup()` (lines 166, 179–186):**
   - Deletes all rows from `daily_activity` (line 166) and inserts `dailyActivity` entries directly from the backup JSON payload (lines 179–186) without recalculating counts from `attempts`.

*(Read path: `src/lib/streak.ts` `getStreakSummary()`, lines 89–92, reads `SELECT attempts_count FROM daily_activity WHERE local_date = ?` as `todayCount`, returned in `report.streak.todayCount` and rendered on Home in `src/app/page.tsx` lines 271–274 as `Today's Progress: {report.streak.todayCount} / {report.streak.dailyGoal}`.)*

---

## 3. All Code Paths Writing to `attempts` (vs Reading `Attempted`)

1. **`src/lib/answers.ts` — `submitAnswer()` (lines 104–120):**
   - Inserts 1 row per submitted answer (`practice`, `wrong_bank`, or `exam` via `src/lib/exam.ts` lines 204–211).
   - Inserts 1 row into `attempts` for every `+ 1` in `daily_activity`.

2. **`src/lib/backup.ts` — `importProgressBackup()` (lines 163, 216–235):**
   - Deletes and re-inserts `attempts` rows directly from the imported JSON backup.

**Read & UI comparison (`src/lib/progress.ts` & UI pages):**
- `src/lib/progress.ts` lines 138–154:
  - Queries all rows from `attempts`.
  - Computes `attemptedDistinct = attemptedIds.size` (`Set` of `a.question_id`, line 146 & 150 & 279).
  - Computes `totalAttempts = attempts.length` (line 154 & 280).
- `src/app/page.tsx`:
  - **Attempted** card (lines 179–185): displays `{report.attemptedDistinct} / {report.totalUsable}` (**`14 / 278`**).
  - **Today's Progress** card (lines 271–274): displays `{report.streak.todayCount} / {report.streak.dailyGoal}` (**`16 / 10`**).
- `src/app/progress/page.tsx`:
  - Subtitle (lines 130–133): also displays `{report.attemptedDistinct} of {report.totalUsable} questions attempted`.

---

## 4. Secondary Risks Observed

1. **`src/lib/exam.ts` — `submitExam()` (lines 177–258):**
   - Reads `existing.submitted_at`, but does not guard against `existing.submitted_at !== null`. A repeated `POST /api/exams/[id]/submit` call for the same exam would re-insert `attempts` rows and re-increment `daily_activity` (both together).
2. **`src/lib/backup.ts` — `importProgressBackup()` (lines 179–186 vs 216–235):**
   - Restores `daily_activity` verbatim from JSON rather than deriving or validating against `attempts`, allowing `daily_activity` and `attempts` to diverge if an edited/partial backup is imported.

---

## 5. Reproduction Query on `data/insureques.db`

```sql
SELECT
  (SELECT local_date FROM daily_activity ORDER BY local_date DESC LIMIT 1) AS today_date,
  (SELECT COALESCE(attempts_count, 0) FROM daily_activity ORDER BY local_date DESC LIMIT 1) AS today_daily_activity,
  (SELECT COUNT(*) FROM attempts) AS total_attempts_rows,
  (SELECT COUNT(DISTINCT question_id) FROM attempts) AS distinct_questions_attempted;

SELECT
  question_id,
  local_date,
  COUNT(*) AS attempt_count,
  GROUP_CONCAT(id || ':' || mode || '=' || is_correct) AS history
FROM attempts
GROUP BY question_id, local_date
HAVING COUNT(*) > 1
ORDER BY question_id;
```

**Observed output from `data/insureques.db`:**

```text
Summary: {
  today_date: '2026-12-16',
  today_daily_activity: 16,
  total_attempts_rows: 16,
  distinct_questions_attempted: 14
}
Duplicate question attempts: [
  {
    question_id: 'Q001',
    local_date: '2026-12-16',
    attempt_count: 2,
    history: '1:practice=0,5:practice=1'
  },
  {
    question_id: 'Q004',
    local_date: '2026-12-16',
    attempt_count: 2,
    history: '4:practice=0,6:practice=0'
  }
]
```

