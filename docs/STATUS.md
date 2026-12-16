# Project Status Inventory (`docs/STATUS.md`)

**Generated:** 2026-12-16  
**Git Baseline:** Initialized repository and committed `"snapshot before handoff"` prior to creating this file.

---

## 1. Phase 1 Corrections

### What the reports say was done
- `data/phase1_report.md`: Reports 61 PDF pages rendered at 300 DPI (`data/pages/page-01.png`–`page-61.png`), 280/280 MCQs extracted via containerized Tesseract (`insureques-ocr:latest`) into `data/questions.json`, schema validation and 5 Python `unittest` cases passing, 124 `needs_review: true` questions visually inspected, and 477 field-level changes proposed in `data/corrections_log.md` while leaving `data/questions.json` unmodified (`1e2fa759...`).
- `data/corrections_applied_diff.md`: Reports applying 477 changes (`476` from `data/corrections_log.md` + `1` additional visual-verification fix on `Q002` `question_ml`, skipping `1` proposed edit on `Q266` `options.a` because `page-58.png` literally prints `റോഷന്‍ കാര്‍ഡ്‌`) to produce `data/questions.corrected.json` with 272 cleared questions and 8 remaining `needs_review: true` (`Q071`, `Q131`, `Q138`, `Q166`, `Q227`, `Q264`, `Q266`, `Q276`).

### Verified on disk
- `data/questions.json` exists (`280` questions, `124` flagged). SHA-256: `1e2fa759173312773c9cfae878735876174dde3e6b1b45437f8b87f604f9cd65` (matches `data/phase1_report.md`).
- `data/corrections_log.md` exists (`477` proposed changes). SHA-256: `024177671b96b95bec4bbf8981d8695a15fc0e8ce63da70181ca6e6045655e38` (matches `02417767...`).
- `data/questions.corrected.json` exists (`280` questions, `8` flagged: `Q071`, `Q131`, `Q138`, `Q166`, `Q227`, `Q264`, `Q266`, `Q276`). SHA-256: `a690cde5a44f573741d91f657d4e9fa42ec493a3ec7e078f5be128bf852f3e86`.
- `data/corrections_applied_diff.md` exists (`628` lines). SHA-256: `58e3ce7c233cf3e596928b4f1616d6409271afe492772773d415070e71f49d58`.
- `data/pages/` contains `61` PNG files (`page-01.png`–`page-61.png`).
- `python3 scripts/validate_questions.py data/questions.corrected.json` passes (`valid: true`, `total: 280`, `needs_review_count: 8`, `errors: []`).
- `python3 -m unittest discover -s tests -v` passes (`7 / 7` tests OK, including `test_corrected_dataset_passes_validation`).

### Missing
- `data/approved_hashes.txt` is **missing** from disk.

---

## 2. Phase 2 Build

### What the reports say was done
- `README.md`: Describes a Next.js + SQLite (`better-sqlite3`) web app serving **278 usable Malayalam MCQs** from `data/questions.corrected.json` (excluding `Q131` and `Q276`, which appear on `/source-issues`), keeping `Q002` + the 6 other in-pool flagged questions flagged (`needs_review: true`), keeping `correct_answer` and `explanation_ml` off question-fetch endpoints, and providing Practice, Exam (plus 25-per-page Print view), Wrong-Answer Bank with SRS (`1, 3, 7, 14` days), Progress & JSON backup/restore, Exact Search, Glossary, Source Issues, and password-gated Admin overrides.
- `public/brand/GENERATION_LOG.md`: Logs 4 generated WebP illustrations (`login-hero`, `login-pattern`, `welcome-empty`, `success-badge` + `-400.webp` variants).

### Verified on disk
- `src/lib/questions.ts`: Excludes `Q131` and `Q276` (`EXCLUDED_QUESTION_IDS`), preserves `Q002` flag (`PRESERVED_FLAG_IDS = new Set(["Q002"])`), reads `data/questions.corrected.json` and `data/topics.json` read-only, merges SQLite overrides (`question_overrides`, `topic_overrides`), and strips `correct_answer` and `explanation_ml` in `toPublicQuestion`.
- SQLite persistence (`src/lib/db.ts`), SRS/answers (`src/lib/srs.ts`, `src/lib/answers.ts`), exams/print (`src/lib/exam.ts`, `src/lib/print.ts`), progress/streaks/backup (`src/lib/progress.ts`, `src/lib/streak.ts`, `src/lib/backup.ts`), exact search (`src/lib/search.ts`), glossary (`src/lib/glossary.ts`), and admin auth (`src/lib/admin-auth.ts`) all exist.
- All 18 API route handlers under `src/app/api/` and all 10 page routes (`/`, `/practice`, `/exam`, `/exam/[id]/print`, `/wrong-bank`, `/progress`, `/search`, `/glossary`, `/source-issues`, `/admin`) exist.
- Supporting data/PWA files exist: `data/topics.json`, `data/glossary.json`, `data/row_crops.json`, `public/manifest.json`, `public/sw.js`, and `public/brand/*.webp`.
- `npm test` (`vitest run`): `8 / 8` test files, `22 / 22` tests pass.
- `npm run build` (`next build`): compiles and passes static/type/lint checks cleanly.

### Missing
- `public/brand/` WebP illustrations exist on disk (`public/brand/GENERATION_LOG.md`, 8 `.webp` files) but are not yet referenced anywhere in `src/`.
- Automated accessibility tests (`axe`) and UI/DOM integration tests for pages are not present.

---

## 3. UI Audit (`docs/ui-audit.md`)

### What the reports say was done
- `docs/ui-audit.md`: Audits all 9 screens + shared shell at `360px`, `768px`, and `1280px`, logging **39 findings** (`5` blocker, `24` major, `10` minor: `AUD-01`–`AUD-39`).
- Marks all **5 blockers** (`AUD-01`, `AUD-02`, `AUD-16`, `AUD-22`, `AUD-25`) as `Fixed`, and `AUD-05` as `Fixed (Tokens & Shared Primitives)` with per-screen migration ongoing in Steps 3–5.
- Marks the remaining **33 findings** (`AUD-03`, `AUD-04`, `AUD-06`–`AUD-15`, `AUD-17`–`AUD-21`, `AUD-23`, `AUD-24`, `AUD-26`–`AUD-39`) as `Open`.

### Verified on disk
- `docs/ui-audit.md` exists (`367` lines).
- **AUD-01 (skip link):** Verified in `src/app/layout.tsx` (lines 53–60) and `src/app/globals.css` (lines 160–179).
- **AUD-02 (focus ring):** Verified in `src/app/globals.css` (lines 148–158, using `var(--focus)` `#1c1c1c` + `2px` `--color-focus-halo` white halo) and `src/app/progress/page.tsx` (lines 139–148, `focus-within-ring` + `min-h-[44px]`). *(Note: `docs/ui-audit.md` describes `#0f172a` from an earlier revision; Step 1 updated `--focus` to `#1c1c1c` and `--focus-outline-width` to `2px`.)*
- **AUD-16 (exam timer loop):** Verified in `src/app/exam/page.tsx` (lines 37–38, 70–115) with `submitError` / `startError` state and guarded `useEffect`.
- **AUD-22 (progress loading error):** Verified in `src/app/progress/page.tsx` (lines 18, 22–34, 90–107) with `loadError`, `role="alert"`, and `Retry` button.
- **AUD-25 (glossary label):** Verified in `src/app/glossary/page.tsx` (lines 43–53) with `<label htmlFor="glossary-filter" className="sr-only">` and `min-h-[44px]`.

### Missing
- All **33 `Open` items** in `docs/ui-audit.md` remain unimplemented, including:
  - Responsive/touch-target/layout fixes (`AUD-03`, `AUD-04`, `AUD-06`–`AUD-15`, `AUD-17`–`AUD-21`, `AUD-24`, `AUD-26`–`AUD-39`).
  - `AUD-23`: `recharts` is not in `package.json`, and `src/app/progress/page.tsx` still renders plain stacked `div` rows without Recharts charts, text summaries, or table toggles.
  - Per-screen migration from legacy `slate-*` / `teal-*` utility classes to `src/styles/tokens.css` and `src/components/ui/` primitives (`Alert`, `Badge`, `Button`, `Card`, `EmptyState`, `ProgressBar`).
  - `axe` accessibility testing on Home, Practice, and other screens.

---

## 4. Design Tokens — Step 1

### What the reports say was done
- `docs/contrast-check.md`: Documents the warm-neutral token system in `src/styles/tokens.css` and records two WCAG 2.1 AA adjustments (`--border-input: #B9B6B1 -> #918E89` for `>= 3.0:1` non-text contrast; `--text-muted: #9B9A96 -> #6E6D69` for `>= 4.5:1` text contrast), with full contrast tables.
- `docs/ui-audit.md` (`AUD-05`): Notes creation of `src/styles/tokens.css`, wiring `@theme inline` and `prefers-reduced-motion` into `src/app/globals.css`, and adding `Button`, `Card`, `Badge`, `ProgressBar`, `EmptyState`, and `Alert` in `src/components/ui/`.

### Verified on disk
- `src/styles/tokens.css` exists (`167` lines) with all surface, border (`--border-input: #918e89`), text (`--text-muted: #6e6d69`), action, status, chart, focus, spacing, radii, shadow, typography, and compatibility alias tokens.
- `docs/contrast-check.md` exists (`79` lines) matching `src/styles/tokens.css`.
- `src/app/globals.css` imports `../styles/tokens.css` (line 2), exposes `@theme inline` tokens (lines 4–63), and includes `@media (prefers-reduced-motion: reduce)` (lines 181–190).
- `src/components/ui/` contains `Alert.tsx`, `Badge.tsx`, `Button.tsx`, `Card.tsx`, `EmptyState.tsx`, `ProgressBar.tsx`, and `index.ts`.

### Missing
- Page routes (`src/app/page.tsx`, `practice`, `exam`, `exam/[id]/print`, `wrong-bank`, `progress`, `search`, `glossary`, `source-issues`, `admin`) and shared feature components (`NavBar.tsx`, `QuestionCard.tsx`, `MalayalamTextWithGlossary.tsx`) still predominantly use legacy `slate-*` and `teal-*` Tailwind classes rather than the Step 1 warm-neutral tokens and `src/components/ui/` primitives.
- `src/app/layout.tsx` line 39 still sets `viewport.themeColor: "#0f766e"`.
- `src/components/ui/Badge.tsx` line 16 `primary` variant still uses `border-teal-200`, and `src/components/ui/Button.tsx` still uses `slate-*` classes for `disabled` states.

---

## 5. Font Loading — Step 2

### What the reports say was done
- No standalone Step 2 report markdown file exists in `docs/`; Step 2 scope is evidenced by `src/__tests__/typography-and-integrity.test.ts` (`Step 2.4`), `docs/screenshots/step2-practice-1280.png`, and `docs/screenshots/step2-practice-360.png`.

### Verified on disk
- `src/app/layout.tsx` (lines 2, 7–27, 48–50): Loads `Inter`, `JetBrains_Mono`, and `Noto_Sans_Malayalam` via `next/font/google` with `display: "swap"` and CSS variables `--font-inter`, `--font-jetbrains-mono`, `--font-noto-ml` applied to `<html>`.
- `src/styles/tokens.css` (lines 62–108): Defines `--token-font-ui`, `--token-font-mono`, `--token-font-ml` (with `"Noto Sans Malayalam", "Kartika", "Meera", system-ui, sans-serif` fallbacks), `--leading-ml: 1.7`, and type scale tokens (`--token-text-page-title: 26px` through `--token-text-helper: 12px`).
- `src/app/globals.css` (lines 27–50, 78–146): Maps `@theme inline` font/type tokens, sets `[lang="ml"] { font-family: var(--font-ml); line-height: var(--leading-ml); }`, and defines `.type-*` utility classes.
- `src/__tests__/typography-and-integrity.test.ts` (4 tests, all passing): Verifies Step 1 & Step 2 tokens, compiled CSS rules via PostCSS + Tailwind, zero `text-xs` or `<12px` arbitrary classes across all `.tsx` files in `src/app` and `src/components`, `lang="ml"` elements using `>= 16px` (`text-ml-body` / `text-base` / `text-lg`) without `font-sans`/`font-mono`/`font-ui`, no pre-submit answer leaks, `Q131`/`Q276` exclusion, `Q002` flag preservation, and byte-identical Malayalam text against `data/questions.corrected.json`.
- Screenshots `docs/screenshots/step2-practice-1280.png` and `docs/screenshots/step2-practice-360.png` exist.

### Missing
- No dedicated Step 2 report markdown document in `docs/`.
- Layout/component-level cleanup across screens (Steps 3–5) has not yet been performed.

