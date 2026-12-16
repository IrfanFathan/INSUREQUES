# WCAG 2.1 AA Contrast Check

**Source of Truth:** `src/styles/tokens.css`  
**Standards Applied:**
- **Normal text (WCAG 2.1 AA 1.4.3):** Contrast ratio `>= 4.5:1`
- **Non-text UI controls, borders, focus rings & graphical objects (WCAG 2.1 AA 1.4.11 / 2.4.7):** Contrast ratio `>= 3.0:1`

---

## Adjustments Made

Two candidate token values failed WCAG 2.1 AA and were darkened while preserving their exact warm-neutral hue offsets:

1. **`--border-input`: `#B9B6B1` -> `#918E89`**
   - **Why adjusted:** `#B9B6B1` measured **2.02:1** against `surface` (`#FFFFFF`) and **1.87:1** against `bg-app` (`#F7F6F4`), failing the WCAG 2.1 AA `>= 3.0:1` requirement for interactive control boundaries.
   - **Result:** `#918E89` keeps the same warm-stone channel offset (`R - G = 3`, `G - B = 5`) and achieves **3.26:1** on `#FFFFFF` and **3.02:1** on `#F7F6F4`.

2. **`--text-muted`: `#9B9A96` -> `#6E6D69`**
   - **Why adjusted:** `#9B9A96` measured **2.61:1** against `bg-app` (`#F7F6F4`), **2.82:1** against `surface` (`#FFFFFF`), and **2.47:1** against `bg-sidebar` (`#F1F0EE`), failing WCAG 2.1 AA `>= 4.5:1` for normal text (and even `< 3.0:1` for large text).
   - **Result:** `#6E6D69` keeps the same warm-grey channel offset (`R - G = 1`, `G - B = 4`) and achieves **5.18:1** on `#FFFFFF`, **4.80:1** on `#F7F6F4`, and **4.55:1** on `#F1F0EE`.

---

## Text Color Pairs (`>= 4.5:1`)

| Foreground Token | Foreground Hex | Background Token | Background Hex | Ratio | Threshold | Result |
| --- | --- | --- | --- | --- | --- | --- |
| `--text-primary` | `#161616` | `--surface` | `#FFFFFF` | 18.10:1 | >= 4.5:1 | PASS |
| `--text-primary` | `#161616` | `--bg-app` | `#F7F6F4` | 16.75:1 | >= 4.5:1 | PASS |
| `--text-primary` | `#161616` | `--bg-sidebar` | `#F1F0EE` | 15.89:1 | >= 4.5:1 | PASS |
| `--text-primary` | `#161616` | `--bg-frame` | `#E6E6E4` | 14.48:1 | >= 4.5:1 | PASS |
| `--text-secondary` | `#6B6B68` | `--surface` | `#FFFFFF` | 5.35:1 | >= 4.5:1 | PASS |
| `--text-secondary` | `#6B6B68` | `--bg-app` | `#F7F6F4` | 4.95:1 | >= 4.5:1 | PASS |
| `--text-secondary` | `#6B6B68` | `--bg-sidebar` | `#F1F0EE` | 4.69:1 | >= 4.5:1 | PASS |
| `--text-muted` | `#6E6D69` | `--surface` | `#FFFFFF` | 5.18:1 | >= 4.5:1 | PASS |
| `--text-muted` | `#6E6D69` | `--bg-app` | `#F7F6F4` | 4.80:1 | >= 4.5:1 | PASS |
| `--text-muted` | `#6E6D69` | `--bg-sidebar` | `#F1F0EE` | 4.55:1 | >= 4.5:1 | PASS |
| `--action-text` | `#FFFFFF` | `--action` | `#1C1C1C` | 17.04:1 | >= 4.5:1 | PASS |
| `--success` | `#15803D` | `--surface` | `#FFFFFF` | 5.02:1 | >= 4.5:1 | PASS |
| `--success` | `#15803D` | `--bg-app` | `#F7F6F4` | 4.64:1 | >= 4.5:1 | PASS |
| `--success` | `#15803D` | `--success-soft` | `#F0FDF4` | 4.79:1 | >= 4.5:1 | PASS |
| `--warning` | `#B45309` | `--surface` | `#FFFFFF` | 5.02:1 | >= 4.5:1 | PASS |
| `--warning` | `#B45309` | `--bg-app` | `#F7F6F4` | 4.65:1 | >= 4.5:1 | PASS |
| `--warning` | `#B45309` | `--warning-soft` | `#FFFBEB` | 4.84:1 | >= 4.5:1 | PASS |
| `--neutral-status` | `#6B6B68` | `--surface` | `#FFFFFF` | 5.35:1 | >= 4.5:1 | PASS |
| `--neutral-status` | `#6B6B68` | `--bg-app` | `#F7F6F4` | 4.95:1 | >= 4.5:1 | PASS |
| `--error` | `#BE123C` | `--surface` | `#FFFFFF` | 6.29:1 | >= 4.5:1 | PASS |
| `--error` | `#BE123C` | `--bg-app` | `#F7F6F4` | 5.82:1 | >= 4.5:1 | PASS |
| `--error` | `#BE123C` | `--error-soft` | `#FFF1F2` | 5.72:1 | >= 4.5:1 | PASS |

---

## UI Controls, Focus & Graphical Objects (`>= 3.0:1`)

| Token | Token Hex | Adjacent Surface Token | Surface Hex | Ratio | Threshold | Result |
| --- | --- | --- | --- | --- | --- | --- |
| `--border-input` | `#918E89` | `--surface` | `#FFFFFF` | 3.26:1 | >= 3.0:1 | PASS |
| `--border-input` | `#918E89` | `--bg-app` | `#F7F6F4` | 3.02:1 | >= 3.0:1 | PASS |
| `--focus` | `#1C1C1C` | `--surface` | `#FFFFFF` | 17.04:1 | >= 3.0:1 | PASS |
| `--focus` | `#1C1C1C` | `--bg-app` | `#F7F6F4` | 15.78:1 | >= 3.0:1 | PASS |
| `--focus` | `#1C1C1C` | `--bg-sidebar` | `#F1F0EE` | 14.96:1 | >= 3.0:1 | PASS |
| `--focus` | `#1C1C1C` | `--bg-frame` | `#E6E6E4` | 13.64:1 | >= 3.0:1 | PASS |
| `--action` | `#1C1C1C` | `--surface` | `#FFFFFF` | 17.04:1 | >= 3.0:1 | PASS |
| `--action` | `#1C1C1C` | `--bg-app` | `#F7F6F4` | 15.78:1 | >= 3.0:1 | PASS |
| `--success` | `#15803D` | `--surface` | `#FFFFFF` | 5.02:1 | >= 3.0:1 | PASS |
| `--warning` | `#B45309` | `--surface` | `#FFFFFF` | 5.02:1 | >= 3.0:1 | PASS |
| `--neutral-status` | `#6B6B68` | `--surface` | `#FFFFFF` | 5.35:1 | >= 3.0:1 | PASS |
| `--chart-dark` | `#161616` | `--surface` | `#FFFFFF` | 18.10:1 | >= 3.0:1 | PASS |
| `--chart-dark` | `#161616` | `--chart-light` | `#D4D2CE` | 11.99:1 | >= 3.0:1 | PASS |

---

## Decorative & Usage Notes

- `--border-subtle` (`#E7E5E2` on `#FFFFFF` = **1.26:1**): Used strictly for decorative card borders (paired with `--shadow-card` and `--surface` over `--bg-app`) and table row dividers. Interactive inputs, selects, and secondary buttons always use `--border-input` (`#918E89`, **3.26:1**).
- `--chart-light` (`#D4D2CE` on `#FFFFFF` = **1.51:1**): Used as the unfilled track background behind `--chart-dark` (`11.99:1` against `--chart-light`) inside a `--border-input`-bordered or `--border-subtle`-framed bar container; progress values are also shown numerically and via `aria-valuenow`.
- `--bg-frame` (`#E6E6E4`): Outer desktop shell frame only; `--text-secondary` (`4.28:1` on `#E6E6E4`) and `--text-muted` are never placed directly on `--bg-frame`.
- `--border-input` (`#918E89`) on `--bg-sidebar` (`#F1F0EE`) measures **2.87:1** (`< 3.0:1`), so any bordered input or secondary control placed in the sidebar must use a `--surface` (`#FFFFFF`, **3.26:1**) fill rather than a transparent fill.

