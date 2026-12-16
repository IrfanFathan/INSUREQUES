import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

function collectTsxFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...collectTsxFiles(full));
    } else if (entry.name.endsWith(".tsx")) {
      out.push(full);
    }
  }
  return out;
}

describe("Step 3.2: Lucide icon mapping, sizes, and accessible icon-only buttons", () => {
  it("uses standardized lucide-react icons without deprecated icons or raw emoji symbols", () => {
    const tsxFiles = [
      ...collectTsxFiles(path.join(process.cwd(), "src/app")),
      ...collectTsxFiles(path.join(process.cwd(), "src/components")),
    ];

    for (const file of tsxFiles) {
      const src = fs.readFileSync(file, "utf8");
      const rel = path.relative(process.cwd(), file);

      expect(src, `${rel} should use Check/X/Star/Timer instead of deprecated icons`).not.toMatch(
        /\b(?:CheckCircle2|XCircle|Bookmark|Clock|ClipboardCheck|AlertCircle)\b/
      );

      // Verify no emoji/dingbat symbol characters are used in TSX
      for (const ch of src) {
        const code = ch.codePointAt(0) ?? 0;
        const isEmojiBlock =
          (code >= 0x2600 && code <= 0x27bf) ||
          (code >= 0x1f300 && code <= 0x1faff);
        expect(isEmojiBlock, `${rel} should not contain emoji/symbol U+${code.toString(16)}`).toBe(false);
      }
    }
  });

  it("ensures every icon-only button across TSX has an accessible name (aria-label or aria-labelledby)", () => {
    const tsxFiles = [
      ...collectTsxFiles(path.join(process.cwd(), "src/app")),
      ...collectTsxFiles(path.join(process.cwd(), "src/components")),
    ];

    const buttonBlockRe = /<button\b([\s\S]*?)>([\s\S]*?)<\/button>/g;
    let checkedButtons = 0;

    for (const file of tsxFiles) {
      const src = fs.readFileSync(file, "utf8");
      const rel = path.relative(process.cwd(), file);
      let match: RegExpExecArray | null;
      while ((match = buttonBlockRe.exec(src)) !== null) {
        checkedButtons++;
        const attrs = match[1];
        const inner = match[2];

        // Strip JSX tags and check for visible text or dynamic label/children expressions
        const strippedText = inner
          .replace(/<[^>]+>/g, " ")
          .replace(/\{[^}]*\}/g, (expr) =>
            /["'`][A-Za-z0-9]|\b(?:children|label|text|title|mistakeLabel|opt|cnt|m\.label|t\.label)\b/.test(expr)
              ? " TEXT "
              : " "
          )
          .trim();

        const hasVisibleText = /[A-Za-z0-9\u0D00-\u0D7F]/.test(strippedText);
        if (!hasVisibleText) {
          const hasAriaName =
            /\baria-label(?:ledby)?=/.test(attrs) || /\btitle=/.test(attrs);
          expect(
            hasAriaName,
            `${rel} has an icon-only <button> without aria-label/aria-labelledby: ${match[0].slice(0, 120)}`
          ).toBe(true);
        }
      }
    }

    expect(checkedButtons).toBeGreaterThan(10);
  });

  it("enforces standardized icon sizes (24px nav, 20px buttons) and aria-hidden on decorative icons", () => {
    const navSrc = fs.readFileSync(
      path.join(process.cwd(), "src/components/NavBar.tsx"),
      "utf8"
    );
    expect(navSrc).toContain('className="h-6 w-6 shrink-0" aria-hidden="true"');

    const cardSrc = fs.readFileSync(
      path.join(process.cwd(), "src/components/QuestionCard.tsx"),
      "utf8"
    );
    expect(cardSrc).toContain('<Volume2 className="h-5 w-5" aria-hidden="true" />');
    expect(cardSrc).toContain('<Flag className="h-5 w-5" aria-hidden="true" />');
    expect(cardSrc).toContain('<StatusIcon className="h-5 w-5" aria-hidden="true" />');
  });
});
