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

function walkSourceFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "__tests__") continue;
      results.push(...walkSourceFiles(fullPath));
    } else if (/\.(css|ts|tsx|js|jsx)$/.test(entry.name)) {
      results.push(fullPath);
    }
  }
  return results;
}

describe("Task 6: Contrast tokens and CSS variable coverage", () => {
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
      /^\|\s*`(--[a-z0-9-]+)`\s*\|\s*`(#[0-9a-fA-F]{6})`\s*\|\s*`(--[a-z0-9-]+)`\s*\|\s*`(#[0-9a-fA-F]{6})`\s*\|\s*([0-9.]+):1\s*\|\s*>=\s*([0-9.]+):1\s*\|\s*PASS\s*\|$/gm;

    let checkedRows = 0;
    const summaryLines: string[] = [];
    let rowMatch: RegExpExecArray | null;
    while ((rowMatch = rowRe.exec(contrastDoc)) !== null) {
      checkedRows++;
      const [, fgTok, fgHex, bgTok, bgHex, docRatioStr, minRatioStr] = rowMatch;
      const minRatio = Number.parseFloat(minRatioStr);
      const docRatio = Number.parseFloat(docRatioStr);

      expect(tokenMap.get(fgTok), `${fgTok} hex mismatch`).toBe(
        fgHex.toLowerCase()
      );
      expect(tokenMap.get(bgTok), `${bgTok} hex mismatch`).toBe(
        bgHex.toLowerCase()
      );

      const computed = contrastRatio(fgHex, bgHex);
      expect(
        Math.abs(computed - docRatio),
        `${fgTok} on ${bgTok} ratio ${computed.toFixed(2)} differs from doc ${docRatioStr}`
      ).toBeLessThan(0.05);
      expect(
        computed,
        `${fgTok} (${fgHex}) on ${bgTok} (${bgHex}) ratio ${computed.toFixed(2)}:1 < ${minRatio}:1`
      ).toBeGreaterThanOrEqual(minRatio);

      summaryLines.push(
        `${fgTok} (${fgHex}) on ${bgTok} (${bgHex}): ${computed.toFixed(2)}:1 (>= ${minRatio}:1) PASS`
      );
    }

    expect(checkedRows).toBe(35);
    console.log(
      `=== CONTRAST CHECK SUMMARY (${checkedRows} pairs) ===\n` +
        summaryLines.join("\n")
    );
  });

  it("defines every var(--...) CSS variable referenced in src/ inside tokens.css or globals.css", () => {
    const tokensCss = fs.readFileSync(
      path.join(process.cwd(), "src/styles/tokens.css"),
      "utf8"
    );
    const globalsCss = fs.readFileSync(
      path.join(process.cwd(), "src/app/globals.css"),
      "utf8"
    );

    const defined = new Set<string>();
    for (const css of [tokensCss, globalsCss]) {
      for (const match of css.matchAll(/(--[a-zA-Z0-9-_]+)\s*:/g)) {
        defined.add(match[1]);
      }
    }

    const undefinedRefs: Array<{ variable: string; files: string[] }> = [];
    const usedMap = new Map<string, Set<string>>();

    for (const file of walkSourceFiles(path.join(process.cwd(), "src"))) {
      const content = fs.readFileSync(file, "utf8");
      for (const match of content.matchAll(/var\(\s*(--[a-zA-Z0-9-_]+)/g)) {
        const varName = match[1];
        if (!usedMap.has(varName)) usedMap.set(varName, new Set());
        usedMap.get(varName)!.add(path.relative(process.cwd(), file));
      }
    }

    for (const [variable, files] of [...usedMap.entries()].sort()) {
      if (!defined.has(variable)) {
        undefinedRefs.push({ variable, files: [...files] });
      }
    }

    expect(
      undefinedRefs,
      `Undefined CSS variables found: ${JSON.stringify(undefinedRefs)}`
    ).toEqual([]);
  });
});

