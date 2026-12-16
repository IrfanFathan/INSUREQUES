#!/usr/bin/env python3
"""Extract Malayalam MCQs from PDF pages using grid detection and Tesseract OCR."""

from __future__ import annotations

import argparse
import concurrent.futures
import json
import os
import re
import subprocess
import tempfile
from pathlib import Path
from typing import Any

import numpy as np
from PIL import Image

ANSWER_MAP = {"1": "a", "2": "b", "3": "c", "4": "d"}
MALAYALAM_RE = re.compile(r"[\u0D00-\u0D7F]")
LATIN_RE = re.compile(r"[A-Za-z]")
MIXED_SCRIPT_RE = re.compile(r"(?:[\u0D00-\u0D7F][A-Za-z]|[A-Za-z][\u0D00-\u0D7F])")
NOISE_SYMBOL_RE = re.compile(r"[|~`^{}\[\]\\<>_=+]")


def detect_pdf_text_layer(pdf_path: Path) -> dict[str, Any]:
    """Check whether the PDF has a text layer and whether Malayalam Unicode is intact."""
    result = subprocess.run(
        ["pdftotext", "-f", "1", "-l", "3", str(pdf_path), "-"],
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        check=False,
    )
    sample = result.stdout or ""
    has_text = len(sample.strip()) > 50
    # Common Excel/Kartika ToUnicode corruption markers:
    # isolated vowel sign/space artifacts like "പ ാ", "പ് ക", "ൈഭിക", "പല" etc.
    mal_chars = len(MALAYALAM_RE.findall(sample))
    broken_space_sign = len(re.findall(r"[\u0D15-\u0D39]\s+[\u0D3E-\u0D4C\u0D57]", sample))
    text_corrupted = has_text and mal_chars > 20 and broken_space_sign >= 3
    return {
        "has_text_layer": has_text,
        "sample_malayalam_chars": mal_chars,
        "broken_glyph_clusters": broken_space_sign,
        "requires_ocr": (not has_text) or text_corrupted,
    }


def cluster_indices(indices: list[int], gap: int = 5) -> list[tuple[int, int]]:
    """Group consecutive pixel indices separated by <= gap."""
    if not indices:
        return []
    groups: list[list[int]] = [[indices[0]]]
    for val in indices[1:]:
        if val - groups[-1][-1] <= gap:
            groups[-1].append(val)
        else:
            groups.append([val])
    return [(g[0], g[-1]) for g in groups]


def detect_table_grid(image: Image.Image) -> tuple[list[tuple[int, int]], list[tuple[int, int]]]:
    """Detect horizontal and vertical table border lines on a rendered page."""
    arr = np.array(image.convert("L"))
    dark = arr < 128
    h_lines = cluster_indices([int(y) for y in np.where(dark.mean(axis=1) > 0.6)[0]])
    v_lines = cluster_indices([int(x) for x in np.where(dark.mean(axis=0) > 0.45)[0]])
    return h_lines, v_lines


def run_tesseract_tsv(image_path: Path, lang: str, psm: int, whitelist: str | None = None) -> dict[str, Any]:
    """Run Tesseract TSV OCR on an image and return reconstructed lines + word confidences."""
    cmd = ["tesseract", str(image_path), "stdout", "-l", lang, "--psm", str(psm)]
    if whitelist:
        cmd.extend(["-c", f"tessedit_char_whitelist={whitelist}"])
    cmd.append("tsv")
    proc = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace", check=False)
    lines_map: dict[tuple[int, int, int], list[tuple[str, float, int, int]]] = {}
    confs: list[float] = []
    low_words: list[tuple[str, float]] = []

    for row in proc.stdout.splitlines()[1:]:
        parts = row.split("\t")
        if len(parts) < 12:
            continue
        level = parts[0]
        if level != "5":
            continue
        text = parts[11].strip()
        if not text:
            continue
        try:
            conf = float(parts[10])
        except ValueError:
            conf = -1.0
        block_num = int(parts[2])
        par_num = int(parts[3])
        line_num = int(parts[4])
        left = int(parts[6])
        width = int(parts[8])
        key = (block_num, par_num, line_num)
        lines_map.setdefault(key, []).append((text, conf, left, width))
        if conf >= 0:
            confs.append(conf)
            if conf < 70:
                low_words.append((text, conf))

    ordered_lines: list[str] = []
    for key in sorted(lines_map.keys()):
        words = [w[0] for w in lines_map[key]]
        ordered_lines.append(" ".join(words))

    raw_text = "\n".join(ordered_lines).strip()
    mean_conf = round(sum(confs) / len(confs), 2) if confs else 0.0
    min_conf = round(min(confs), 2) if confs else 0.0
    return {
        "text": raw_text,
        "lines": ordered_lines,
        "mean_conf": mean_conf,
        "min_conf": min_conf,
        "low_words": low_words,
    }


def join_cell_lines(lines: list[str]) -> str:
    """Join wrapped cell lines cleanly while preserving numbered list breaks."""
    cleaned = [line.strip() for line in lines if line.strip()]
    if not cleaned:
        return ""
    out: list[str] = [cleaned[0]]
    for line in cleaned[1:]:
        if re.match(r"^(?:I{1,3}|IV|V)\s*[:.]", line):
            out.append("\n" + line)
        else:
            out.append(" " + line)
    return "".join(out).strip()


def crop_with_padding(img: Image.Image, box: tuple[int, int, int, int], pad: int = 30, tight_bbox: bool = False) -> Image.Image:
    """Crop a cell region with white padding for clean Tesseract boundary recognition."""
    crop = img.crop(box)
    if tight_bbox:
        # Trim empty whitespace around small digits so single chars like 1/4/8 aren't lost
        inv = crop.point(lambda p: 255 - p if p < 200 else 0)
        bbox = inv.getbbox()
        if bbox:
            crop = crop.crop(bbox)
    padded = Image.new("L", (crop.width + pad * 2, crop.height + pad * 2), 255)
    padded.paste(crop, (pad, pad))
    return padded


def ocr_single_page(args: tuple[int, str]) -> list[dict[str, Any]]:
    """Extract and OCR all table rows from a single rendered page."""
    page_num, page_path_str = args
    page_path = Path(page_path_str)
    img = Image.open(page_path).convert("L")
    h_lines, v_lines = detect_table_grid(img)
    if len(v_lines) != 8:
        raise RuntimeError(f"{page_path.name}: expected 8 vertical grid lines, got {len(v_lines)}")

    # Page 1 has a title banner row + header row; pages 2+ have a header row
    start_row = 2 if page_num == 1 else 1
    rows_out: list[dict[str, Any]] = []

    with tempfile.TemporaryDirectory() as tmpdir:
        tmp = Path(tmpdir)
        for r in range(start_row, len(h_lines) - 1):
            y0 = h_lines[r][1] + 4
            y1 = h_lines[r + 1][0] - 4
            if y1 - y0 < 10:
                continue

            cell_results: list[dict[str, Any]] = []
            for c in range(7):
                x0 = v_lines[c][1] + 4
                x1 = v_lines[c + 1][0] - 4
                is_digit_col = c in (0, 6)
                cell_img = crop_with_padding(img, (x0, y0, x1, y1), pad=24 if is_digit_col else 30, tight_bbox=is_digit_col)
                cell_file = tmp / f"p{page_num}_r{r}_c{c}.png"
                cell_img.save(cell_file)

                if is_digit_col:
                    ocr = run_tesseract_tsv(cell_file, lang="eng", psm=6, whitelist="0123456789")
                else:
                    ocr = run_tesseract_tsv(cell_file, lang="mal", psm=6)
                cell_results.append(ocr)

            sno_text = re.sub(r"\D", "", cell_results[0]["text"])
            ans_digit = re.sub(r"\D", "", cell_results[6]["text"])
            q_text = join_cell_lines(cell_results[1]["lines"])
            opt_a = join_cell_lines(cell_results[2]["lines"])
            opt_b = join_cell_lines(cell_results[3]["lines"])
            opt_c = join_cell_lines(cell_results[4]["lines"])
            opt_d = join_cell_lines(cell_results[5]["lines"])

            text_confs = [cell_results[i]["mean_conf"] for i in range(1, 6) if cell_results[i]["mean_conf"] > 0]
            min_cell_conf = min((cell_results[i]["min_conf"] for i in range(1, 6)), default=0.0)
            avg_conf = round(sum(text_confs) / len(text_confs), 2) if text_confs else 0.0
            low_words = []
            for i in range(1, 6):
                low_words.extend(cell_results[i]["low_words"])

            rows_out.append({
                "source_page": page_num,
                "page_image": f"data/pages/{page_path.name}",
                "sno_raw": sno_text,
                "correct_digit_raw": ans_digit,
                "question_ml": q_text,
                "question_lines": cell_results[1]["lines"],
                "options": {"a": opt_a, "b": opt_b, "c": opt_c, "d": opt_d},
                "option_lines": {
                    "a": cell_results[2]["lines"],
                    "b": cell_results[3]["lines"],
                    "c": cell_results[4]["lines"],
                    "d": cell_results[5]["lines"],
                },
                "ocr_stats": {
                    "avg_conf": avg_conf,
                    "min_word_conf": min_cell_conf,
                    "low_conf_words": low_words,
                },
            })
    return rows_out


def main() -> None:
    parser = argparse.ArgumentParser(description="Extract Malayalam MCQs from PDF via 300 DPI OCR.")
    parser.add_argument("--pdf", type=Path, default=Path("/home/irfan/Downloads/IRDA QUESTION BANK MALAYALAM.pdf"))
    parser.add_argument("--pages-dir", type=Path, default=Path("data/pages"))
    parser.add_argument("--out", type=Path, default=Path("data/raw_extracted.json"))
    parser.add_argument("--workers", type=int, default=max(2, (os.cpu_count() or 4) // 2))
    args = parser.parse_args()

    text_info = detect_pdf_text_layer(args.pdf)
    print("PDF text layer probe:", json.dumps(text_info), flush=True)

    page_files = sorted(args.pages_dir.glob("page-*.png"))
    if not page_files:
        raise FileNotFoundError(f"No page-*.png images found in {args.pages_dir}")

    tasks = []
    for pf in page_files:
        m = re.search(r"page-(\d+)\.png$", pf.name)
        if not m:
            continue
        tasks.append((int(m.group(1)), str(pf)))

    all_rows: list[dict[str, Any]] = []
    with concurrent.futures.ProcessPoolExecutor(max_workers=args.workers) as pool:
        for page_rows in pool.map(ocr_single_page, tasks):
            all_rows.extend(page_rows)

    all_rows.sort(key=lambda r: (r["source_page"], int(r["sno_raw"]) if r["sno_raw"].isdigit() else 9999))
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(
        json.dumps({"probe": text_info, "rows": all_rows}, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    print(f"Extracted {len(all_rows)} rows -> {args.out}", flush=True)


if __name__ == "__main__":
    main()

