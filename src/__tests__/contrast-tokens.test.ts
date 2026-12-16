import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "").trim();
  const num = Number.parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function linearChannel(c: number): number {
  const srgb = c / 255;
  return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex);
  return (
    0.2126 * linearChannel(r) +
    0.7152 * linearChannel(g) +
    0.0722 * linearChannel(b)
  );
}

function contrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

describe("Step 3.8: Contrast tokens and shared UI components", () => {
  it("matches every token hex in docs/contrast-check.md to src/styles/tokens.css and satisfies WCAG 2.1 AA thresholds", () => {
    const tokensCss = fs.readFileSync(
      path.join(process.cwd(), "src/styles/tokens.css"),
      "utf8"
    );
    const contrastDoc = fs.readFileSync(
      path.join(process.cwd(), "docs/contrast-check.md"),
      "utf8"
    );

    const tokenMap = new Map<string, string>();
    const tokenRe = /(--[a-z0-9-]+)\s*:\s*(#[0-9a-fA-F]{6})\s*;/g;
    let m: RegExpExecArray | null;
    while ((m = tokenRe.exec(tokensCss)) !== null) {
      tokenMap.set(m[1], m[2].toLowerCase());
    }

    expect(tokenMap.get("--border-input")).toBe("#918e89");
    expect(tokenMap.get("--text-muted")).toBe("#6e6d69");

    const rowRe =
      /^\|\s*`(--[a-z0-9-]+)`\s*\|\s*`(#[0-9a-fA-F]{6})`\s*\|\s*`(--[a-z0-9-]+)`\s*\|\s*`(#[0-9a-fA-F]{6})`\s*\|\s*[0-9.]+:1\s*\|\s*>=\s*([0-9.]+):1\s*\|\s*PASS\s*\|$/gm;

    let checkedRows = 0;
    let rowMatch: RegExpExecArray | null;
    while ((rowMatch = rowRe.exec(contrastDoc)) !== null) {
      checkedRows++;
      const [, fgTok, fgHex, bgTok, bgHex, minRatioStr] = rowMatch;
      const minRatio = Number.parseFloat(minRatioStr);

      expect(tokenMap.get(fgTok), `${fgTok} hex mismatch`).toBe(
        fgHex.toLowerCase()
      );
      expect(tokenMap.get(bgTok), `${bgTok} hex mismatch`).toBe(
        bgHex.toLowerCase()
      );

      const computed = contrastRatio(fgHex, bgHex);
      expect(
        computed,
        `${fgTok} (${fgHex}) on ${bgTok} (${bgHex}) ratio ${computed.toFixed(2)}:1 < ${minRatio}:1`
      ).toBeGreaterThanOrEqual(minRatio);
    }

    expect(checkedRows).toBeGreaterThanOrEqual(30);
  });
});

