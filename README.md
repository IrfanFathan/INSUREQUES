# InsureQues Malayalam — Insurance Exam Prep

A Next.js + SQLite study platform for practicing **278 usable Malayalam insurance MCQs** (out of 280 total in `data/questions.corrected.json`, excluding source-incomplete `Q131` and `Q276`), with spaced repetition, timed mock exams, cropped source-page verification, and admin overrides.

---

## Setup

### Prerequisites
- Node.js 22+ (tested on Node v24.18.0) and npm 9+
- Python 3.10+ (for dataset validation & unit tests)

### Install & Run Locally
```bash
npm install
cp .env.example .env.local
# Edit .env.local and set a strong ADMIN_PASSWORD
npm run dev
```

Open `http://localhost:3000`.

### Environment Variables
| Variable | Default | Description |
| --- | --- | --- |
| `ADMIN_PASSWORD` | _(required for `/admin`)_ | Password checked by `/api/admin/*`, `GET /api/reports`, and `PUT /api/glossary` |
| `SQLITE_DB_PATH` | `data/insureques.db` | Path to the SQLite database file (created automatically on first run) |

---

## Running Tests & Dataset Validator

### JavaScript / TypeScript Tests (Vitest)
```bash
npm test
```

### Question Dataset Validator & Python Unit Tests
```bash
python3 scripts/validate_questions.py data/questions.corrected.json
python3 -m unittest discover -s tests -v
```

### Production Build Check
```bash
npm run build
npm start
```

---

## Question Data & Rules

- **Source of truth:** `data/questions.corrected.json` (read-only; never written or normalized by the web app).
- **Excluded from practice & exam pools:** `Q131` (`#NAME?` Excel error) and `Q276` (truncated on page 60). Both are listed on `/source-issues` with `review_reason`.
- **Flagged for review (`needs_review: true`):** `Q002`, `Q071`, `Q138`, `Q166`, `Q227`, `Q264`, `Q266` remain in the 278-question pool and display `"Source text may have errors - report"`.
- **Server-side answer checking:** `GET /api/questions` and `GET /api/questions/[id]` never return `correct_answer` or `explanation_ml`. Grading occurs strictly in `POST /api/answer` and `POST /api/exams/[id]/submit`.
- **Search behavior:** `/search` uses **exact-character matching** on stored Malayalam and English text. It does **not** normalize Unicode or transliterate, and does **not** treat Malayalam text with and without Zero-Width Joiner (`U+200D`) as equal.

---

## How to Add or Edit Questions

1. **Non-destructive runtime edits (recommended):**
   Sign in at `/admin` using `ADMIN_PASSWORD`. Edits to question text, options, `explanation_ml` (`human-written` or `AI-drafted, unreviewed`), `needs_review` status, and topic tags are saved in SQLite (`question_overrides` and `topic_overrides`) and merged on read without altering `data/questions.corrected.json`.
2. **Updating the source JSON dataset:**
   - Update `data/questions.corrected.json` following the schema in `scripts/validate_questions.py` (`id`, `source_page`, `page_image`, `question_ml`, `options` `{a,b,c,d}`, `correct_answer`, `answer_source`, `explanation_ml`, `confidence`, `needs_review`, `review_reason`).
   - Add matching topic entries in `data/topics.json` (`policy_basics`, `underwriting`, `claims`, `regulations`, `riders_and_products`, `other`).
   - If adding new page images in `data/pages/`, regenerate row crop coordinates (`data/row_crops.json`) if row-level cropping is desired; otherwise `/api/page-image` falls back to serving the full page resized to 1200px wide.
   - Run both validation commands above before deploying:
     ```bash
     python3 scripts/validate_questions.py data/questions.corrected.json
     python3 -m unittest discover -s tests -v
     npm test
     ```

---

## Deployment

Because this app uses **SQLite (`better-sqlite3`)** and reads images from `data/pages/`, deploy to a persistent Node.js host (VPS, Docker container, Railway/Fly.io with a persistent volume) rather than an ephemeral serverless filesystem:

1. Ensure `data/questions.corrected.json`, `data/topics.json`, `data/glossary.json`, `data/row_crops.json`, and `data/pages/` are present on disk.
2. Mount a persistent volume for `SQLITE_DB_PATH` (e.g. `/var/data/insureques.db`).
3. Set `ADMIN_PASSWORD` in your production environment.
4. Build and start:
   ```bash
   npm ci
   npm run build
   npm start
   ```

