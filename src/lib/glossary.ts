import fs from "node:fs";
import path from "node:path";
import type { GlossaryTerm } from "./types";

export function getGlossaryFilePath(): string {
  return path.resolve(process.cwd(), "data/glossary.json");
}

export function loadGlossary(): GlossaryTerm[] {
  const filePath = getGlossaryFilePath();
  if (!fs.existsSync(filePath)) {
    return [];
  }
  const raw = fs.readFileSync(filePath, "utf8");
  return JSON.parse(raw) as GlossaryTerm[];
}

export function saveGlossary(terms: GlossaryTerm[]): void {
  const filePath = getGlossaryFilePath();
  fs.writeFileSync(filePath, JSON.stringify(terms, null, 2) + "\n", "utf8");
}

export function findGlossaryMatchesInText(
  text: string,
  glossary: GlossaryTerm[]
): GlossaryTerm[] {
  const matched: GlossaryTerm[] = [];
  const seen = new Set<string>();
  for (const entry of glossary) {
    if (seen.has(entry.id)) continue;
    const hit = entry.aliases.some((alias) => {
      if (!alias) return false;
      if (/^[A-Za-z0-9\s-]+$/.test(alias)) {
        const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        return new RegExp(`\\b${escaped}\\b`, "i").test(text);
      }
      return text.includes(alias);
    });
    if (hit) {
      seen.add(entry.id);
      matched.push(entry);
    }
  }
  return matched;
}

