# UI & Accessibility Design Audit

**Scope:** All Next.js screens and shared components inspected at `360px` (mobile), `768px` (tablet), and `1280px` (desktop).
**Standards Checked:**
- Malayalam line height (`>= 1.6`) and wrapping inside option buttons and cards
- Contrast (WCAG 2.1 AA: `>= 4.5:1` normal text, `>= 3:1` large text, UI borders, and focus rings)
- Touch targets (`>= 44px × 44px` interactive controls)
- Consistent spacing, type scale, button styles, and single-concept Lucide icons
- Empty, loading, and error states on every data screen
- Semantic HTML, labels, live regions (`role="status"` / `role="alert"`), and reduced motion

**Severity Definitions:**
- **blocker**: Prevents keyboard/screen-reader usage, hides critical feedback/focus, breaks layout/readability on target viewports, or risks infinite/silent failures.
- **major**: Fails WCAG 2.1 AA contrast or 44px touch-target rules, lacks required loading/empty/error states, degrades Malayalam readability, or omits required chart/interaction polish.
- **minor**: Visual/token inconsistency, icon size/concept mismatch, or spacing/polish improvement.

---

## Summary Counts

| Severity | Count |
| --- | --- |
| Blocker | 5 |
| Major | 24 |
| Minor | 10 |
| **Total** | **39** |

---

## Global Shell, Tokens & Shared Components

### AUD-01 — No skip-to-content link before 10-link sticky navigation
- **Severity:** `blocker`
- **File:** `src/app/layout.tsx` (lines 41–44), `src/components/NavBar.tsx` (lines 33–78)
- **Viewports:** All (`360px`, `768px`, `1280px`)
- **Category:** Accessibility (WCAG 2.4.1 Bypass Blocks)
- **Finding:** Keyboard users must tab through 10 navigation links (brand + 9 route links) on every page load before reaching `<main>`.
- **Status:** Fixed — Added `.skip-link` (`Skip to main content`) and `#main-content` target in `src/app/layout.tsx` and `src/app/globals.css`.

### AUD-02 — Focus ring (`#0f766e`) blends with selected/active `#0f766e` (`bg-teal-700` / `ring-teal-700`) elements and fails visibility on hidden file input
- **Severity:** `blocker`
- **Files:** `src/app/globals.css` (lines 27–34), `src/app/progress/page.tsx` (lines 112–121), `src/components/QuestionCard.tsx` (lines 447, 473)
- **Viewports:** All
- **Category:** Contrast & Focus Visibility (WCAG 2.4.7 / 2.4.11)
- **Finding:**
  1. `globals.css` uses `outline: 3px solid #0f766e; outline-offset: 2px;`. On active nav links (`bg-teal-700`), primary buttons (`bg-teal-700`), and selected option buttons (`ring-2 ring-teal-700 bg-teal-50`), the focus outline uses the same `#0f766e` hue and blends into the selection ring/border.
  2. On Progress (`src/app/progress/page.tsx:112-121`), `"Import JSON"` hides `<input type="file" className="sr-only">` inside a `<label>`. Tabbing to it focuses the invisible input with no visible focus indicator on the `<label>`.
- **Status:** Fixed — Updated `:focus-visible` in `src/app/globals.css` to high-contrast `--color-focus` (`#0f172a`) with white halo, and added `.focus-within-ring` + `min-h-[44px]` to Progress `Import JSON` label.

### AUD-03 — Sticky header wraps 9 nav items into 2–3 rows on `360px`, crowding mobile viewport; nav touch targets are `36px`
- **Severity:** `major`
- **File:** `src/components/NavBar.tsx` (lines 33–78)
- **Viewports:** `360px` (wrapping & height), `768px`, `1280px` (touch targets)
- **Category:** Touch Targets & Responsive Layout
- **Finding:** All 9 nav links use `min-h-[36px]` (below 44px minimum). At `360px`, `flex-wrap` pushes the header height to ~130px while sticky, consuming excessive vertical space during Practice and Exam. Brand `<Link>` (line 36) also has no `min-h-[44px]` height.
- **Status:** Open

### AUD-04 — Low border contrast on inputs, cards, and unselected option buttons (`slate-200`/`slate-300` on white)
- **Severity:** `major`
- **Files:** `src/app/globals.css` (line 8), `src/components/QuestionCard.tsx` (lines 297, 467), `src/app/exam/page.tsx` (line 370), `src/app/practice/page.tsx` (line 164), `src/app/search/page.tsx` (line 60), `src/app/glossary/page.tsx` (line 47)
- **Viewports:** All
- **Category:** Contrast (WCAG 2.1 AA 1.4.11 Non-text Contrast `>= 3:1`)
- **Finding:** `border-slate-200` (`#e2e8f0`, ~1.3:1 on white) and `border-slate-300` (`#cbd5e1`, ~1.6:1 on white) are used as the sole boundary for interactive inputs, selects, and option buttons, falling below the 3:1 UI component contrast threshold.
- **Status:** Open

### AUD-05 — Missing centralized design tokens, shared UI primitives, and `prefers-reduced-motion` support
- **Severity:** `major`
- **Files:** `src/app/globals.css` (lines 3–34), all pages/components
- **Viewports:** All
- **Category:** Design System & Motion
- **Finding:** Colors, radii, spacing, button variants, badges, alerts, and empty states are duplicated inline across pages with inconsistent primary/accent hues (`teal-700` vs `slate-900` vs `emerald-700`). Transitions (`transition-colors`) omit explicit `150ms` timing and there is no `@media (prefers-reduced-motion: reduce)` rule.
- **Status:** Fixed (Tokens & Shared Primitives) — Created `src/styles/tokens.css`, wired `@theme inline` and `prefers-reduced-motion` into `src/app/globals.css`, and added `Button`, `Card`, `Badge`, `ProgressBar`, `EmptyState`, and `Alert` in `src/components/ui/`. (Per-screen migration ongoing in Steps 3–5.)

### AUD-06 — Navigation and status icons mismatch size rules and single-concept mapping
- **Severity:** `minor`
- **Files:** `src/components/NavBar.tsx` (lines 18–27, 73), `src/components/QuestionCard.tsx` (lines 5–14, 322, 336, 480, 485), `src/app/exam/page.tsx` (lines 312, 326)
- **Viewports:** All
- **Category:** Icons
- **Finding:**
  1. Nav icons are `14px` (`h-3.5 w-3.5`) instead of `24px`, and button icons are `14px` instead of `20px`.
  2. Bookmark uses `Bookmark` instead of `Star` (while Home copy at `src/app/page.tsx:250` says `"star button"`).
  3. Correct/Incorrect use `CheckCircle2`/`XCircle` instead of `Check`/`X`; Exam timer uses `Clock` instead of `Timer`.
  4. `NavBar` and several headings place icons next to text that repeats the concept (e.g., `BookOpen` next to `"Glossary"` / `"Insurance Glossary"`).
- **Status:** Open

### AUD-07 — Offline indicator lacks live-region semantics
- **Severity:** `minor`
- **Files:** `src/components/NavBar.tsx` (lines 47–52), `src/components/OfflineRegister.tsx` (lines 8–16)
- **Viewports:** All
- **Category:** Accessibility
- **Finding:** `#offline-indicator` toggles `hidden` imperatively via DOM manipulation without `role="status"` or `aria-live="polite"`.
- **Status:** Open

---

## Screen 1: Home (`src/app/page.tsx`)

### AUD-08 — Missing loading and error states; flashes fallback metrics (`278`, `0`, `Q001`)
- **Severity:** `major`
- **File:** `src/app/page.tsx` (lines 19–35, 65–116)
- **Viewports:** All
- **Category:** Loading & Error States
- **Finding:** Before `/api/progress` responds, the dashboard renders hardcoded fallback numbers (`278`, `0`, `0%`, `Q001`) with no loading indicator, and `loadProgress` has no error handling or retry UI if the request fails.
- **Status:** Open

### AUD-09 — Daily target form lacks explicit label association, `44px` touch targets, and save status feedback
- **Severity:** `major`
- **File:** `src/app/page.tsx` (lines 37–52, 129–148)
- **Viewports:** All
- **Category:** Touch Targets, Forms & Interaction Feedback
- **Finding:** Daily target `<input type="number">` (`py-1`, ~30px) and `"Set"` button (`min-h-[34px]`) are below `44px`. Submitting `handleSaveGoal` provides no confirmation (`role="status"`) or error (`role="alert"`) message.
- **Status:** Open

### AUD-10 — Home metric copy & card wrapping issues at `360px`
- **Severity:** `minor`
- **File:** `src/app/page.tsx` (lines 104–113, 196–252)
- **Viewports:** `360px`
- **Category:** Layout & Consistency
- **Finding:** In the 2-column metric grid at `360px`, `"Wrong-Answer Bank"` and `"(X due)"` (`text-rose-600`, borderline ~4.5:1 contrast on `bg-slate-50`) wrap tightly. Study card copy (`line 250`) references `"star button"` which doesn't match the `Bookmark` icon currently rendered.
- **Status:** Open

---

## Screen 2: Practice (`src/app/practice/page.tsx`, `src/components/QuestionCard.tsx`, `src/components/MalayalamTextWithGlossary.tsx`)

### AUD-11 — Right-hand status column inside option buttons squeezes Malayalam text on `360px`; `14px` explanation text is cramped
- **Severity:** `major`
- **File:** `src/components/QuestionCard.tsx` (lines 489–513, 604)
- **Viewports:** `360px` (wrapping), All (typography)
- **Category:** Malayalam Line Height & Wrapping
- **Finding:**
  1. Each option button (`p-3`) reserves a `shrink-0` right-hand column for the status icon/label (`Selected` / `Correct` / `Incorrect`) even when unselected, compressing Malayalam option text at `360px` into a narrow column and increasing line wraps.
  2. `<span lang="ml">` inside flex lacks `min-w-0 flex-1`, risking horizontal push on long tokens.
  3. Explanation text (`line 604`) uses `text-sm` (`14px`) instead of `15px–16px` (`text-base`), making dense Malayalam conjuncts harder to scan.
- **Status:** Open

### AUD-12 — Undersized touch targets (`24px–40px`) across Practice filters and `QuestionCard` actions
- **Severity:** `major`
- **Files:** `src/app/practice/page.tsx` (lines 110, 136, 151, 164, 198, 208), `src/components/QuestionCard.tsx` (lines 320, 330, 345, 415, 445, 625, 654), `src/components/MalayalamTextWithGlossary.tsx` (lines 101–109, 131)
- **Viewports:** All (critical on `360px`)
- **Category:** Touch Targets
- **Finding:** All filter pills (`min-h-[38px]`), range inputs (`~30px`), topic `<select>` (`min-h-[36px]`), `Previous`/`Next` (`min-h-[36px]`), card actions (`Read aloud`, `Save`, `Report error`, `Send Report`: `min-h-[36px]`), confidence buttons (`min-h-[40px]`), mistake tag buttons (`min-h-[38px]`), `"Show full page"` (`~16px` inline button), and glossary popover close button (`p-1`, `~24px`) are below `44px`. Inline glossary term `<button>` elements inside `<p lang="ml">` also have `< 28px` vertical hit height on mobile.
- **Status:** Open

### AUD-13 — No sticky bottom action bar on mobile Practice for Submit / Next
- **Severity:** `major`
- **File:** `src/components/QuestionCard.tsx` (lines 525–553)
- **Viewports:** `360px`
- **Category:** Mobile Interaction Polish
- **Finding:** On `360px` mobile, wrapped Malayalam options and post-submit feedback/source images push `Submit Answer` and `Next Question` out of the initial thumb zone, requiring repeated scrolling between options and controls.
- **Status:** Open

### AUD-14 — Silent network/API failures and missing `role="status"` / `role="alert"` on Practice actions
- **Severity:** `major`
- **Files:** `src/app/practice/page.tsx` (lines 49–64), `src/components/QuestionCard.tsx` (lines 164–226, 405, 637)
- **Viewports:** All
- **Category:** Error & Status Feedback
- **Finding:**
  1. `practice/page.tsx` has no error UI if `/api/questions` fails.
  2. `handleToggleBookmark` silently catches errors; `handleMistakeTag` and `handleSendReport` ignore non-OK HTTP responses; `reportSent` and `mistakeSaved` lack `role="status"`.
- **Status:** Open

### AUD-15 — Glossary inline popover uses `role="dialog"` without Escape/focus management
- **Severity:** `minor`
- **File:** `src/components/MalayalamTextWithGlossary.tsx` (lines 116–143)
- **Viewports:** All
- **Category:** Accessibility
- **Finding:** Inline definition panel uses `role="dialog"` without Escape-key dismissal or focus return to the trigger button (an inline disclosure region or Escape handler with focus return is needed).
- **Status:** Open

---

## Screen 3: Exam (`src/app/exam/page.tsx`, `src/app/exam/[id]/print/page.tsx`, `src/components/PrintTriggerButton.tsx`)

### AUD-16 — Auto-submit timer loop on API error when `secondsLeft === 0`
- **Severity:** `blocker`
- **File:** `src/app/exam/page.tsx` (lines 62–96)
- **Viewports:** All
- **Category:** Error Handling & State Reliability
- **Finding:** In `finishExam`, if `POST /api/exams/${examId}/submit` fails (`!res.ok` or network error), `result` stays `null` and no error banner is shown; the `useEffect` watching `[examId, result, secondsLeft]` with `secondsLeft <= 0` then re-triggers `finishExam()` continuously and leaves the user stuck without feedback.
- **Status:** Fixed — Added `submitError` & `startError` handling and guarded timer `useEffect` in `src/app/exam/page.tsx` with a Retry Submit button.

### AUD-17 — Question palette uses `32px × 36px` buttons and relies on color alone for answered state
- **Severity:** `major`
- **File:** `src/app/exam/page.tsx` (lines 422–449)
- **Viewports:** All (`360px` especially)
- **Category:** Touch Targets & Color-Only State
- **Finding:** Palette buttons are `h-8 w-9` (`32px × 36px`, below `44px`), lack descriptive `aria-label` / `aria-current` for screen readers (e.g., `"Question 3, answered"`), and distinguish answered vs. unanswered solely by background tint (`bg-teal-100` vs `bg-slate-100`).
- **Status:** Open

### AUD-18 — Undersized touch targets on Exam setup, active header, results, and Print button
- **Severity:** `major`
- **Files:** `src/app/exam/page.tsx` (lines 143, 149, 184, 245, 270, 279, 324, 333, 404, 414), `src/components/PrintTriggerButton.tsx` (line 8)
- **Viewports:** All
- **Category:** Touch Targets & Error States
- **Finding:** Question count buttons (`min-h-[42px]`), inputs/selects (`~38px`), `Print Paper` (`min-h-[36px]`), `Finish & Grade` (`min-h-[36px]`), `Previous`/`Next` (`min-h-[40px]`), result actions (`min-h-[40px]`), `Review Question` (`~26px`), and `PrintTriggerButton` (`min-h-[38px]`) are all under `44px`. `startExam` (lines 38–60) also lacks an error alert if `POST /api/exams` fails.
- **Status:** Open

### AUD-19 — Exam option buttons share Malayalam wrapping & focus issues; print paper uses `12px` Malayalam option text
- **Severity:** `minor`
- **Files:** `src/app/exam/page.tsx` (lines 360–396), `src/app/exam/[id]/print/page.tsx` (line 67)
- **Viewports:** `360px`, Print
- **Category:** Malayalam Typography & Wrapping
- **Finding:** Active exam option buttons share the same right-hand status column squeeze at `360px` as `QuestionCard`. Print page renders Malayalam options at `text-xs` (`12px`).
- **Status:** Open

---

## Screen 4: Wrong-Answer Bank (`src/app/wrong-bank/page.tsx`)

### AUD-20 — Undersized filter/pagination touch targets (`34px–36px`) and missing error state
- **Severity:** `major`
- **File:** `src/app/wrong-bank/page.tsx` (lines 38–52, 93, 108, 142, 152)
- **Viewports:** All
- **Category:** Touch Targets & Error States
- **Finding:** Filter tabs (`All in bank`, `Due now`) use `min-h-[36px]` and pagination buttons (`Previous`, `Next`) use `min-h-[34px]`. `loadBank` has no `catch` or error banner if `/api/wrong-bank` fails.
- **Status:** Open

### AUD-21 — Empty state lacks a clear next-step action
- **Severity:** `minor`
- **File:** `src/app/wrong-bank/page.tsx` (lines 123–128)
- **Viewports:** All
- **Category:** Empty States
- **Finding:** Empty state renders plain text without an action button (e.g., `"View all in bank"` when filtered to due items, or `"Go to Practice"` when bank is empty).
- **Status:** Open

---

## Screen 5: Progress (`src/app/progress/page.tsx`)

### AUD-22 — `loadReport` gets permanently stuck on `"Loading progress..."` if `/api/progress` fails
- **Severity:** `blocker`
- **File:** `src/app/progress/page.tsx` (lines 21–30, 82–88)
- **Viewports:** All
- **Category:** Loading & Error States
- **Finding:** If `/api/progress` fails or returns non-OK, `report` remains `null` forever with no error alert or retry action.
- **Status:** Fixed — Added `loadError` state, `role="alert"` error banner, and Retry button in `src/app/progress/page.tsx`.

### AUD-23 — Progress breakdowns use plain rows instead of Recharts visualizations with table alternatives and `< 5 attempts` guard
- **Severity:** `major`
- **File:** `src/app/progress/page.tsx` (lines 223–314)
- **Viewports:** All (`360px` chart overflow risk if unguarded)
- **Category:** Data Visualization & Screen-Reader Accessibility
- **Finding:** Accuracy by Range, Accuracy by Confidence, Mistake Tags, and Topic Accuracy are plain stacked `div` rows rather than labeled charts (`recharts`) with text summaries, screen-reader data table toggles, distinct pattern highlighting for `"Sure but wrong"`, attempt counts per topic bar, and a `< 5 attempts` threshold message.
- **Status:** Open

### AUD-24 — Undersized controls (`Export`/`Import` `38px`, `Review` link `~28px`) and `11px` badge text
- **Severity:** `major`
- **File:** `src/app/progress/page.tsx` (lines 107, 112, 189, 343)
- **Viewports:** All
- **Category:** Touch Targets & Type Scale
- **Finding:** `Export JSON` / `Import JSON` (`min-h-[38px]`) and `"Review"` link (`px-3 py-1.5`, ~28px) fall under `44px`. Topic badge uses `text-[11px]` (below 12px minimum).
- **Status:** Open

---

## Screen 6: Glossary (`src/app/glossary/page.tsx`)

### AUD-25 — Search input has no accessible `<label>` or `aria-label` (placeholder-only)
- **Severity:** `blocker`
- **File:** `src/app/glossary/page.tsx` (lines 42–48)
- **Viewports:** All
- **Category:** Accessibility (WCAG 1.3.1 / 4.1.2)
- **Finding:** Filter `<input type="search">` relies solely on `placeholder`, leaving screen readers without a persistent accessible name; height is also `< 44px`.
- **Status:** Fixed — Added `<label htmlFor="glossary-filter" className="sr-only">Filter glossary terms</label>` and `min-h-[44px]` in `src/app/glossary/page.tsx`.

### AUD-26 — Missing loading, empty, and error states on Glossary
- **Severity:** `major`
- **File:** `src/app/glossary/page.tsx` (lines 8–16, 51–73)
- **Viewports:** All
- **Category:** Loading, Empty & Error States
- **Finding:** Initial fetch shows no loading state, network errors are swallowed (`.catch(() => {})`), and filtering to 0 matches renders an empty container with no feedback or reset action.
- **Status:** Open

---

## Screen 7: Search (`src/app/search/page.tsx`)

### AUD-27 — Search input has no `<label>` or `aria-label`; missing error state and initial empty-state guidance
- **Severity:** `major`
- **File:** `src/app/search/page.tsx` (lines 21–35, 54–72)
- **Viewports:** All
- **Category:** Accessibility, States & Touch Targets
- **Finding:**
  1. `<input type="search">` lacks a connected `<label>` or `aria-label`.
  2. Initial state (`query === ""`) renders blank space below the card; API errors are silently ignored (`if (res.ok)` only, no `catch`).
  3. `"Open in Practice"` link (`line 99`, `px-3 py-1`, ~26px) and search input (`~38px`) are below `44px`.
- **Status:** Open

### AUD-28 — Malayalam search result options rendered at `12px` (`text-xs`)
- **Severity:** `minor`
- **File:** `src/app/search/page.tsx` (lines 105–115)
- **Viewports:** All
- **Category:** Malayalam Type Scale
- **Finding:** Option text in search results uses `text-xs` (`12px`), making Malayalam vowel signs and conjuncts difficult to read, especially at `360px`.
- **Status:** Open

---

## Screen 8: Source Issues (`src/app/source-issues/page.tsx`)

### AUD-29 — Missing loading, empty, and error states on Source Issues
- **Severity:** `major`
- **File:** `src/app/source-issues/page.tsx` (lines 8–16, 36–69)
- **Viewports:** All
- **Category:** Loading, Empty & Error States
- **Finding:** Initial fetch renders nothing while loading, swallows errors silently (`.catch(() => {})`), and shows no empty-state card when `issues` is empty.
- **Status:** Open

### AUD-30 — Malayalam question text rendered at `text-sm` (`14px`) without card/badge consistency
- **Severity:** `minor`
- **File:** `src/app/source-issues/page.tsx` (lines 43–57)
- **Viewports:** All
- **Category:** Type Scale & Consistency
- **Finding:** Excluded question text uses `text-sm` instead of `text-base` with explicit Malayalam line-height token.
- **Status:** Open

---

## Screen 9: Admin (`src/app/admin/page.tsx`)

### AUD-31 — Login password input and glossary JSON textarea lack `<label>` / `aria-label`
- **Severity:** `major`
- **File:** `src/app/admin/page.tsx` (lines 170–176, 473–478)
- **Viewports:** All
- **Category:** Accessibility (WCAG 1.3.1 / 4.1.2)
- **Finding:** Both inputs rely only on placeholder or surrounding paragraph text instead of a programmatic `<label htmlFor>` or `aria-label`.
- **Status:** Open

### AUD-32 — Undersized touch targets across Admin login, tabs, report actions, checkbox, and save buttons
- **Severity:** `major`
- **File:** `src/app/admin/page.tsx` (lines 184, 212, 261, 273, 350, 458, 484)
- **Viewports:** All
- **Category:** Touch Targets
- **Finding:** `Unlock Admin` (`min-h-[40px]`), tab pills (`min-h-[36px]`), `Edit Override` / `Mark Resolved` (`~26px`), `"Mark as Reviewed"` native checkbox (`~13px` box), `Save Override` (`min-h-[42px]`), and `Save Glossary File` (`min-h-[40px]`) are all under `44px`.
- **Status:** Open

### AUD-33 — Mobile `360px` form overflow/cramping in Question select and 2-column metadata selects
- **Severity:** `major`
- **File:** `src/app/admin/page.tsx` (lines 331–347, 415–449)
- **Viewports:** `360px`
- **Category:** Responsive Layout
- **Finding:**
  1. `Select Question` `<select>` (`ml-2`, line 337) inside flex header has no `w-full` / `max-w-full` cap and overflows `360px` with long option labels (`[unsure topic]`).
  2. `Explanation Status` and `Topic Tag` use `grid-cols-2` at all widths (line 415), squeezing selects to ~140px on `360px` and clipping `"AI-drafted, unreviewed"`.
- **Status:** Open

### AUD-34 — Missing loading, error, and accessible status feedback on Admin mutations
- **Severity:** `major`
- **File:** `src/app/admin/page.tsx` (lines 90–156, 453–455, 479–481)
- **Viewports:** All
- **Category:** Loading, Error & Status Feedback
- **Finding:**
  1. Login has no loading/disabled state and `handleLogin` ignores network errors.
  2. `handleSaveQuestion` and `handleResolveReport` silently ignore non-OK responses or network failures.
  3. `saveMsg` lacks `role="status"`; `glossaryMsg` lacks `role="status"` / `role="alert"` and styles error text (`"Invalid JSON syntax."`) with positive `text-teal-800` instead of error styling.
- **Status:** Open

---

## Cross-Cutting Verification Notes (for Steps 2–6)
- **AUD-35 (minor):** `Practice` / `QuestionCard` / `Exam` use `bg-slate-900` vs `bg-teal-700` inconsistently for primary actions (`Next Question` vs `Submit Answer`).
- **AUD-36 (minor):** Icon-only buttons (`MalayalamTextWithGlossary` close button, future icon-only controls) must all have verified `aria-label` tests.
- **AUD-37 (minor):** `Progress` needs screen-reader text summaries and `<table>` toggles for every chart (Recharts).
- **AUD-38 (minor):** `text-slate-500` (`#64748b`) on `bg-slate-50`/`bg-slate-100` (`QuestionCard.tsx` lines 355, 409, 526, 599) sits very close to the 4.5:1 boundary; moving secondary helper text to `slate-600` (`#475569`, ~7:1) improves legibility across LCDs.
- **AUD-39 (minor):** `disabled:opacity-40` / `disabled:opacity-50` (`Practice`, `Exam`, `QuestionCard`) reduces contrast of disabled button text below 3:1; dedicated disabled surface/ink tokens (`bg-slate-100 text-slate-500 border-slate-300`) are cleaner.

