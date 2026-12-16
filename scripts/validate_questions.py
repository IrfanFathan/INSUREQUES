#!/usr/bin/env python3
"""Validation module and CLI for Malayalam MCQ database (data/questions.json)."""

from __future__ import annotations

import argparse
import json
import re
from collections import Counter
from pathlib import Path
from typing import Any

EXPECTED_TOTAL = 280
REQUIRED_KEYS = {
    "id",
    "source_page",
    "question_ml",
    "options",
    "correct_answer",
    "answer_source",
    "explanation_ml",
    "confidence",
    "needs_review",
    "review_reason",
}
VALID_OPTIONS = ("a", "b", "c", "d")
VALID_ANSWER_SOURCES = {"answer_key", "explanation", "inferred"}
VALID_CONFIDENCES = {"high", "medium", "low"}

ID_RE = re.compile(r"^Q(\d{3,})$")
MALAYALAM_RE = re.compile(r"[\u0D00-\u0D7F]")
LATIN_MIXED_RE = re.compile(r"(?:[\u0D00-\u0D7F][A-Za-z]|[A-Za-z][\u0D00-\u0D7F])")
LATIN_WORD_RE = re.compile(r"\b[A-Za-z]{1,}\b")
OCR_NOISE_CHARS_RE = re.compile(r"[|~`^{}\[\]\\<>_=+॥।]")

ALLOWED_LATIN_TOKENS = frozenset({
    "ULIP",
    "NBFC",
    "SEBI",
    "TPAs",
    "IGMS",
    "GRA",
    "USA",
    "I",
    "II",
    "III",
    "IV",
})
ALLOWED_PAREN_ROMAN_RE = re.compile(r"\((?:i|ii|iii|iv)\)")
ALLOWED_MIXED_ROMAN_RE = re.compile(r"(?<![\u0D00-\u0D7FA-Za-z])(?:IV|III|II|I)(?=ഉം)")
PRESERVED_SOURCE_TYPOS: dict[tuple[str, str], tuple[str, ...]] = {
    ("Q063", "question_ml"): ("വിശാല്‍", "രാഹുല്‍"),
    ("Q120", "options.c"): ("+E343",),
    ("Q143", "question_ml"): ("+B371",),
    ("Q165", "options.b"): (".D389",),
}


def check_text_anomalies(
    text: str,
    field_name: str,
    check_short: bool = True,
    qid: str | None = None,
) -> list[str]:
    """Return human-readable anomaly reasons for a text field without mutating it."""
    reasons: list[str] = []
    stripped = text.strip()
    if not stripped:
        reasons.append(f"{field_name} is empty")
        return reasons

    if check_short and len(stripped) < 10:
        reasons.append(f"{field_name} shorter than 10 chars ({len(stripped)} chars)")

    cleaned = stripped
    if qid is not None and (qid, field_name) in PRESERVED_SOURCE_TYPOS:
        for typo_token in PRESERVED_SOURCE_TYPOS[(qid, field_name)]:
            cleaned = cleaned.replace(typo_token, "")
    cleaned = ALLOWED_PAREN_ROMAN_RE.sub(" ", cleaned)
    cleaned = ALLOWED_MIXED_ROMAN_RE.sub(" ", cleaned)

    if LATIN_MIXED_RE.search(cleaned):
        reasons.append(f"{field_name} has Latin letters mixed directly into Malayalam")
    elif MALAYALAM_RE.search(cleaned):
        allowed = set(ALLOWED_LATIN_TOKENS)
        if qid == "Q273":
            allowed.update({"a", "b", "c"})
        latin_tokens = [tok for tok in LATIN_WORD_RE.findall(cleaned) if tok not in allowed]
        if latin_tokens:
            reasons.append(f"{field_name} contains Latin tokens alongside Malayalam: {', '.join(latin_tokens[:5])}")

    noise = sorted(set(OCR_NOISE_CHARS_RE.findall(cleaned)))
    if noise:
        reasons.append(f"{field_name} has suspicious OCR symbols: {''.join(noise)}")

    if "#NAME?" in stripped or "#VALUE!" in stripped or "#REF!" in stripped:
        reasons.append(f"{field_name} contains Excel formula error ({stripped})")

    return reasons


def validate_questions(questions: list[dict[str, Any]], expected_total: int = EXPECTED_TOTAL) -> dict[str, Any]:
    """Validate extracted question records and return structured errors, warnings, and summary."""
    errors: list[str] = []
    flagged: list[dict[str, Any]] = []
    seen_nums: list[int] = []

    for idx, q in enumerate(questions):
        qid = q.get("id", f"<index {idx}>")
        missing_keys = sorted(REQUIRED_KEYS - set(q.keys()))
        if missing_keys:
            errors.append(f"{qid}: missing required keys {missing_keys}")

        m = ID_RE.match(str(q.get("id", "")))
        if not m:
            errors.append(f"{qid}: invalid id format (expected Q001..)")
        else:
            seen_nums.append(int(m.group(1)))

        if not isinstance(q.get("source_page"), int) or q["source_page"] < 1:
            errors.append(f"{qid}: invalid source_page {q.get('source_page')!r}")

        options = q.get("options")
        if not isinstance(options, dict) or set(options.keys()) != set(VALID_OPTIONS):
            errors.append(f"{qid}: options must contain exactly keys a, b, c, d")
        else:
            for opt_key in VALID_OPTIONS:
                val = options.get(opt_key)
                if not isinstance(val, str) or not val.strip():
                    errors.append(f"{qid}: option '{opt_key}' is empty")

        correct = q.get("correct_answer")
        if correct not in VALID_OPTIONS:
            errors.append(f"{qid}: invalid correct_answer {correct!r}")
        elif isinstance(options, dict) and not str(options.get(correct, "")).strip():
            errors.append(f"{qid}: correct_answer '{correct}' points to empty option")

        ans_src = q.get("answer_source")
        if ans_src not in VALID_ANSWER_SOURCES:
            errors.append(f"{qid}: invalid answer_source {ans_src!r}")
        if ans_src == "inferred" and not q.get("needs_review"):
            errors.append(f"{qid}: inferred answer must have needs_review=true")

        conf = q.get("confidence")
        if conf not in VALID_CONFIDENCES:
            errors.append(f"{qid}: invalid confidence {conf!r}")

        if not isinstance(q.get("needs_review"), bool):
            errors.append(f"{qid}: needs_review must be boolean")

        q_text = str(q.get("question_ml", ""))
        if not q_text.strip():
            errors.append(f"{qid}: question_ml is empty")

        # Check text anomaly rules (short text / OCR noise) must be flagged with needs_review + reason
        anomalies = check_text_anomalies(q_text, "question_ml", check_short=True, qid=qid)
        if isinstance(options, dict):
            for opt_key in VALID_OPTIONS:
                opt_val = str(options.get(opt_key, ""))
                anomalies.extend(check_text_anomalies(opt_val, f"options.{opt_key}", check_short=False, qid=qid))
                if len(opt_val.strip()) < 2:
                    anomalies.append(f"options.{opt_key} shorter than 2 chars ({len(opt_val.strip())} chars)")

        if anomalies and not q.get("needs_review"):
            errors.append(f"{qid}: text anomaly detected ({'; '.join(anomalies)}) but needs_review is false")
        if q.get("needs_review") and not str(q.get("review_reason", "")).strip():
            errors.append(f"{qid}: needs_review is true but review_reason is empty")

        if q.get("needs_review"):
            flagged.append({
                "id": qid,
                "source_page": q.get("source_page"),
                "page_image": q.get("page_image", ""),
                "confidence": conf,
                "review_reason": q.get("review_reason", ""),
            })

    # Sequence / count / gaps / duplicate checks
    counts = Counter(seen_nums)
    duplicates = sorted(n for n, c in counts.items() if c > 1)
    expected_set = set(range(1, expected_total + 1))
    seen_set = set(seen_nums)
    missing_nums = sorted(expected_set - seen_set)
    extra_nums = sorted(seen_set - expected_set)

    if len(questions) != expected_total:
        errors.append(f"Total question count is {len(questions)}, expected {expected_total}")
    if duplicates:
        errors.append(f"Duplicate question numbers: {duplicates}")
    if missing_nums:
        errors.append(f"Missing question numbers: {missing_nums}")
    if extra_nums:
        errors.append(f"Extra question numbers: {extra_nums}")

    conf_counts = Counter(q.get("confidence") for q in questions)
    return {
        "valid": len(errors) == 0,
        "total": len(questions),
        "expected_total": expected_total,
        "missing_numbers": missing_nums,
        "extra_numbers": extra_nums,
        "duplicate_numbers": duplicates,
        "confidence_counts": {
            "high": conf_counts.get("high", 0),
            "medium": conf_counts.get("medium", 0),
            "low": conf_counts.get("low", 0),
        },
        "needs_review_count": len(flagged),
        "flagged": flagged,
        "errors": errors,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Validate data/questions.json schema and Malayalam quality rules.")
    parser.add_argument("path", nargs="?", type=Path, default=Path("data/questions.json"))
    parser.add_argument("--expected-total", type=int, default=EXPECTED_TOTAL)
    args = parser.parse_args()

    questions = json.loads(args.path.read_text(encoding="utf-8"))
    if not isinstance(questions, list):
        raise ValueError("questions.json must be a JSON array")

    report = validate_questions(questions, expected_total=args.expected_total)
    print(json.dumps({k: v for k, v in report.items() if k != "flagged"}, ensure_ascii=False, indent=2))
    return 0 if report["valid"] else 1


if __name__ == "__main__":
    raise SystemExit(main())

