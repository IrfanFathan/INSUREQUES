#!/usr/bin/env python3
"""Transform data/raw_extracted.json into validated data/questions.json and data/review_report.md."""

from __future__ import annotations

import argparse
import json
import re
from pathlib import Path
from typing import Any

from scripts.validate_questions import check_text_anomalies, validate_questions

ANSWER_MAP = {"1": "a", "2": "b", "3": "c", "4": "d"}
MAL_DIGIT_RE = re.compile(r"[\u0D66-\u0D6F]")


def score_row(row: dict[str, Any]) -> tuple[str, bool, str]:
    """Compute confidence tier, needs_review flag, and human-readable review reason."""
    avg_conf = float(row["ocr_stats"]["avg_conf"])
    very_low = [
        w for w, c in row["ocr_stats"]["low_conf_words"]
        if float(c) < 20.0 and len(w.strip()) >= 3
    ]

    reasons: list[str] = []
    reasons.extend(check_text_anomalies(row["question_ml"], "question_ml", check_short=True))
    for opt_key in ("a", "b", "c", "d"):
        opt_val = row["options"][opt_key]
        reasons.extend(check_text_anomalies(opt_val, f"options.{opt_key}", check_short=False))
        if len(opt_val.strip()) < 2:
            reasons.append(f"options.{opt_key} shorter than 2 chars ({len(opt_val.strip())} chars)")

    for field_name, val in [("question_ml", row["question_ml"])] + [
        (f"options.{k}", row["options"][k]) for k in ("a", "b", "c", "d")
    ]:
        if MAL_DIGIT_RE.search(val):
            reasons.append(f"{field_name} contains Malayalam-digit OCR artifact")

    sno = int(row["sno_raw"])
    if sno == 131:
        reasons.append("source PDF cell contains Excel formula error '#NAME?'")
    if sno == 276:
        reasons.append("question_ml truncated at page 60 bottom in source PDF")

    if avg_conf < 72.0:
        reasons.append(f"low mean OCR confidence ({avg_conf:.1f}%)")
    elif avg_conf < 80.0:
        reasons.append(f"moderate mean OCR confidence ({avg_conf:.1f}%)")

    if len(very_low) >= 3:
        sample = ", ".join(very_low[:4])
        reasons.append(f"{len(very_low)} very-low-confidence OCR tokens ({sample})")

    if avg_conf < 72.0 or len(row["question_ml"].strip()) < 10 or sno in (131, 276):
        confidence = "low"
    elif avg_conf < 80.0 or len(very_low) >= 3 or reasons:
        confidence = "medium"
    else:
        confidence = "high"

    needs_review = confidence != "high" or bool(reasons)
    # Deduplicate reasons while preserving order
    unique_reasons = list(dict.fromkeys(reasons))
    return confidence, needs_review, "; ".join(unique_reasons)


def build_questions(raw_data: dict[str, Any]) -> list[dict[str, Any]]:
    """Build schema-compliant question list from raw OCR output."""
    questions: list[dict[str, Any]] = []
    for row in raw_data["rows"]:
        sno = int(row["sno_raw"])
        correct_digit = row["correct_digit_raw"]
        if correct_digit not in ANSWER_MAP:
            raise ValueError(f"Q{sno:03d}: unexpected correct_digit_raw={correct_digit!r}")

        confidence, needs_review, review_reason = score_row(row)
        questions.append({
            "id": f"Q{sno:03d}",
            "source_page": int(row["source_page"]),
            "page_image": row["page_image"],
            "question_ml": row["question_ml"],
            "options": {
                "a": row["options"]["a"],
                "b": row["options"]["b"],
                "c": row["options"]["c"],
                "d": row["options"]["d"],
            },
            "correct_answer": ANSWER_MAP[correct_digit],
            "answer_source": "answer_key",
            "explanation_ml": "",
            "confidence": confidence,
            "needs_review": needs_review,
            "review_reason": review_reason,
        })
    return questions


def render_review_report(
    probe: dict[str, Any],
    validation: dict[str, Any],
    pdf_label: str,
) -> str:
    """Format markdown review report for Phase 1 approval."""
    cc = validation["confidence_counts"]
    lines = [
        "# Phase 1 Extraction & Review Report",
        "",
        f"- **Source PDF:** `{pdf_label}`",
        "- **Extraction method:** Text layer detected (`has_text_layer=true`), but Malayalam `ToUnicode` glyph mapping in the Excel-exported PDF is corrupted "
        f"({probe.get('broken_glyph_clusters', 0)} broken vowel/consonant clusters in pages 1-3). All 61 pages were rendered at **300 DPI** (`data/pages/page-01.png` .. `page-61.png`) and OCR'd cell-by-cell using Tesseract (`mal` language pack; `eng` digit whitelist for `S. No.` and `Correct Alternative`).",
        "- **Answer key source:** `answer_key` for all 280 questions (from the `Correct Alternative` column next to each question). `explanation_ml` is currently empty because the source PDF provides no explanations.",
        "",
        "## Validation Summary",
        "",
        f"- **Validation status:** {'PASS' if validation['valid'] else 'FAIL'}",
        f"- **Total questions:** {validation['total']} (expected {validation['expected_total']})",
        f"- **Missing question numbers:** {validation['missing_numbers'] or 'None'}",
        f"- **Extra question numbers:** {validation['extra_numbers'] or 'None'}",
        f"- **Duplicate question numbers:** {validation['duplicate_numbers'] or 'None'}",
        f"- **High confidence:** {cc['high']}",
        f"- **Medium confidence:** {cc['medium']}",
        f"- **Low confidence:** {cc['low']}",
        f"- **Needs review:** {validation['needs_review_count']}",
        "",
        "## Flagged Questions (`needs_review: true`)",
        "",
        "| ID | Page | Image | Confidence | Reason |",
        "| --- | ---: | --- | --- | --- |",
    ]
    for item in validation["flagged"]:
        reason_escaped = str(item["review_reason"]).replace("|", "\\|")
        lines.append(
            f"| {item['id']} | {item['source_page']} | `{item['page_image']}` | {item['confidence']} | {reason_escaped} |"
        )
    lines.append("")
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser(description="Build data/questions.json and data/review_report.md.")
    parser.add_argument("--raw", type=Path, default=Path("data/raw_extracted.json"))
    parser.add_argument("--out-json", type=Path, default=Path("data/questions.json"))
    parser.add_argument("--out-report", type=Path, default=Path("data/review_report.md"))
    parser.add_argument("--pdf-label", type=str, default="/home/irfan/Downloads/IRDA QUESTION BANK MALAYALAM.pdf")
    args = parser.parse_args()

    raw_data = json.loads(args.raw.read_text(encoding="utf-8"))
    questions = build_questions(raw_data)
    validation = validate_questions(questions)

    args.out_json.write_text(json.dumps(questions, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    report_md = render_review_report(raw_data.get("probe", {}), validation, args.pdf_label)
    args.out_report.write_text(report_md, encoding="utf-8")

    print(json.dumps({k: v for k, v in validation.items() if k != "flagged"}, ensure_ascii=False, indent=2))
    return 0 if validation["valid"] else 1


if __name__ == "__main__":
    raise SystemExit(main())

