# Phase 1 Activity, Validation & Correction Report

**Project:** Malayalam Insurance Exam Prep (`INSUREQUES`)  
**Date:** 2026-12-16  
**Status:** Phase 1 complete; `data/corrections_log.md` awaiting approval before updating `data/questions.json` or starting Phase 2 (no UI built yet).

---

## 1. Summary of Achievements

| Item | Result | Artifact / Location |
| --- | --- | --- |
| ECC Lifecycle Hooks | Enabled (`minimal` profile) | `.agents/ecc/setup.json`, `.agents/hooks.json` |
| Source PDF | Located (`61` pages, `280` MCQs) | `/home/irfan/Downloads/IRDA QUESTION BANK MALAYALAM.pdf` |
| Page Images | Rendered `61` pages at `300 DPI` | `data/pages/page-01.png` – `data/pages/page-61.png` |
| Extraction & OCR | `280 / 280` rows extracted via Tesseract (`mal`) | `scripts/extract_pdf.py`, `data/raw_extracted.json` |
| Structured Dataset | `280` UTF-8 MCQs (`Q001`–`Q280`), schema valid | `data/questions.json` (unchanged pending log approval) |
| Validation & Tests | `validate_questions.py`: PASS; `unittest`: `5 / 5` OK | `scripts/validate_questions.py`, `tests/test_validation.py` |
| Initial Review Report | `156` high, `108` medium, `16` low (`124` flagged) | `data/review_report.md` |
| Visual Correction Pass | `124` flagged reviewed (`477` field changes, `122` cleared, `2` still flagged) | `data/corrections_log.md` |

---

## 2. What We Did & How We Did It

### 2.1 ECC Hook Configuration
1. Inspected `.agents/ecc-install-state.json`, `.agents/plugins/ecc/plugin.json`, `.agents/mcp_config.json`, and Antigravity's `GetAllPlugins` RPC output. Verified `ecc-universal` `2.2.3` (`antigravity-project`, `full` profile) was active, with `ecc` plugin enabled (`disabled: false`) and `ecc-memory` MCP configured, while hooks were initially declined (`"hookConsent": "declined"`).
2. Executed `/home/irfan/Downloads/ECC/install.sh --target antigravity --profile full --enable-hooks --json` with `ECC_HOOK_PROFILE=minimal`, generating:
   - `.agents/ecc/setup.json` (`{"hooks": {"enabled": true, "profile": "minimal"}}`)
   - `.agents/hooks.json` (`PreToolUse`, `PostToolUse`, and `Stop` hooks via `.agents/scripts/antigravity/hook-bridge.js`)

### 2.2 PDF Diagnosis & Strategy Selection
1. Located `/home/irfan/Downloads/IRDA QUESTION BANK MALAYALAM.pdf` (`975,310` bytes, `61` pages, `Microsoft® Excel® 2013` export).
2. Probed fonts (`pdffonts`) and extracted text (`pdftotext`) against rendered page images (`page-01.png`, `page-60.png`, `page-61.png`).
3. **Critical finding:** Although `pdftotext` returned `225,700` bytes across 61 pages, the embedded `Kartika-Bold` and `NirmalaUI-Bold` `ToUnicode` CMap tables corrupt Malayalam vowel signs, chillu clusters, and consonants (`29` broken clusters in pages 1–3 alone, e.g., `പോളിസിയിൽ` → `പ ാളിസിയിൽ`, `ലഭിക്കുന്നത്` → `ൈഭികുന്നത്`, `വ്യവസ്ഥപ്രകാരം` → `വയവസ്ഥപ് കാരം`).
4. Consequently, direct PDF text extraction was rejected in favor of **300 DPI rendering + cell-level Tesseract OCR** so Malayalam text could be captured accurately.

### 2.3 Containerized OCR Pipeline & Calibration
1. Because `tesseract` and `numpy` were absent on the host and passwordless `sudo` was unavailable, built a reusable local Docker image `insureques-ocr:latest` (`ubuntu:24.04` + `tesseract-ocr` `5.3.4`, `tesseract-ocr-mal` `4.1.0`, `tesseract-ocr-eng` `4.1.0`, `poppler-utils`, `python3-pil`, `python3-numpy`).
2. Rendered all `61` PDF pages at `300 DPI` using `pdftoppm -png -r 300` into `data/pages/`.
3. Detected horizontal and vertical table grid borders on every page (`detect_table_grid` in `scripts/extract_pdf.py`), confirming `8` vertical borders (`7` columns) on all `61` pages (`0` anomalous pages) and exactly `280` data rows.
4. Tuned OCR per column:
   - **Malayalam cells (`Question Bank`, `Alternative 1–4`):** Cropped inside borders with `30px` white padding and ran `tesseract -l mal --psm 6 tsv` to preserve Malayalam UTF-8 text and obtain word-level confidence scores.
   - **Digit cells (`S. No.`, `Correct Alternative`):** Tightly cropped around ink bounding boxes (`tight_bbox=True`, `24px` padding) and ran `tesseract -l eng --psm 6 -c tessedit_char_whitelist=0123456789`.

### 2.4 Schema Assembly, Validation & Unit Testing
1. Implemented `scripts/validate_questions.py` (`validate_questions`, `check_text_anomalies`) checking:
   - Exact total count (`280`) and sequential IDs (`Q001`–`Q280`) with no gaps or duplicates
   - Required schema keys (`id`, `source_page`, `question_ml`, `options`, `correct_answer`, `answer_source`, `explanation_ml`, `confidence`, `needs_review`, `review_reason`)
   - Exactly `4` non-empty options (`a`, `b`, `c`, `d`) and valid `correct_answer` membership
   - Automatic `needs_review` enforcement for inferred answers, short text (`< 10` chars on questions, `< 2` chars on options), mixed Latin/Malayalam script, suspicious OCR symbols, and Excel formula errors
2. Implemented `scripts/build_phase1.py` to build `data/questions.json` (preserving Malayalam UTF-8 verbatim without normalization or translation) and `data/review_report.md`.
3. Added `tests/test_validation.py` (`5` `unittest` cases) and verified both validator and tests pass.

### 2.5 Phase 1 Visual Correction Pass
1. Grouped all `124` `needs_review: true` questions across `55` distinct page images (`data/pages/page-*.png`) into `5` parallel visual-review batches (`23`–`26` questions each).
2. For each flagged question, opened its source PNG image, located its row by `S. No.`, cross-checked `Correct Alternative` against `correct_answer`, and compared `question_ml` and `options.a`–`d` directly against the image.
3. Logged every real discrepancy (Malayalam conjuncts/chillus/vowel signs, false spaces from mid-word column wrapping, Roman numerals `I`–`IV` / `(i)`–`(iv)`, English acronyms `NBFC`/`SEBI`/`ULIP`/`TPAs`/`IGMS`/`GRA`/`USA`, and stray symbols `|`, `॥`, `[`, `]`, Malayalam digits) into `data/corrections_log.md` (`477` field-level changes across `124` questions), while leaving `data/questions.json` untouched (`sha256`: `1e2fa759173312773c9cfae878735876174dde3e6b1b45437f8b87f604f9cd65`).

---

## 3. Warnings, Issues & Errors

### 3.1 Resolved Execution & Tooling Issues
1. **Broken PDF `ToUnicode` CMap:** Solved by falling back to 300 DPI rendering + cell-level Tesseract OCR.
2. **Missing host OCR packages & no `sudo`:** Solved cleanly using Docker (`insureques-ocr:latest`).
3. **Docker `buildx` warning:** `docker build` reported missing `docker-buildx` CLI plugin and fell back to the legacy builder cleanly.
4. **Initial inline script failure (`task-69`):** Host `python3` lacked `numpy`; canceled task and executed inside `insureques-ocr:latest`.
5. **`-l mal+eng` and `--psm 7` OCR regressions (resolved in second pass):**
   - `-l mal+eng` produced bogus Latin misfires (`QW lo`, `GON} YO`, `oU`, `ABW`); switching to `-l mal` eliminated false Latin tokens.
   - `--psm 7` missed `3` single-digit cells (`Q008` `S. No.`, `Q029` and `Q058` `Correct Alternative`); tight-bbox cropping + `--psm 6` achieved `280 / 280` digit accuracy.

### 3.2 Remaining Source PDF & Dataset Issues
1. **Q131 (`data/pages/page-31.png`) — Remains flagged (`needs_review: true`):** The source PDF cell literally displays `#NAME?` (an Excel formula error). `question_ml` is queued to change from OCR `1൧ിഗി0?` to `#NAME?` in `corrections_log.md`, and the question remains flagged.
2. **Q276 (`data/pages/page-60.png`) — Remains flagged (`needs_review: true`):** Question text is cut off at the bottom of page 60 after `III: ഒരു ഉപഭോക്താവ്‌ പേടിയോടെ നിങ്ങളുടെ` and statement `IV` (referenced in `options.d`) is missing from the PDF. Visible OCR errors were logged for correction, and the question remains flagged.
3. **Literal Excel typos in source PDF preserved verbatim (`needs_review: false` after matching page images):**
   - `Q120` (`data/pages/page-29.png`, `options.c`): literally prints `രേഖാ+E343 മൂലം`
   - `Q143` (`data/pages/page-34.png`, `question_ml`): literally prints `കൊടുത്തിരിക്കുന്നതില്+B371`
   - `Q165` (`data/pages/page-38.png`, `options.b`): literally prints `വിലയിരുത്തല്.D389`
   - `Q273` (`data/pages/page-59.png`, `question_ml`): literally prints `അംഗ്യകൃതമല്ലാത്തത്`
4. **Validator strictness vs. restored Roman numerals/acronyms:** Once `corrections_log.md` is applied, `validate_questions.py` will need an allowlist/update for legitimate English acronyms (`ULIP`, `NBFC`, `SEBI`, `TPAs`, `IGMS`, `GRA`, `USA`, `Human Life Value`, `Contracts of Adhesion`), Roman numerals (`I`–`IV`, `(i)`–`(iv)`, `Iഉം IIഉം`), and verified source-PDF cell anomalies (`Q120`, `Q143`) so valid restored items do not re-trigger false-positive Latin/symbol errors.
5. **Empty explanations:** All `280` questions have `explanation_ml: ""` because the source PDF contains only the `Correct Alternative` column without explanations.
6. **Note on `high`-confidence baseline items (`156` questions):** Only the `124` `needs_review: true` questions were visually inspected in this pass. A spot check of `Q002` (`high` confidence) during initial testing showed one subtle OCR slip (`രള്ളിക്കയുന്ന` vs `തള്ളിക്കളയുന്ന`), so `high`-confidence questions can still be refined later via the Phase 2 Admin page if desired.

---

## 4. Next Steps (Awaiting Approval)
1. Approve [data/corrections_log.md](file:///home/irfan/develop/INSUREQUES/data/corrections_log.md) to apply the `477` field updates to [data/questions.json](file:///home/irfan/develop/INSUREQUES/data/questions.json) (and update `data/review_report.md` + `scripts/validate_questions.py` allowlists).
2. Confirm approval to begin **Phase 2 (Website)** and specify any stack preference (e.g., Next.js App Router with server-side answer validation so `correct_answer` is never exposed to the client before submission).

