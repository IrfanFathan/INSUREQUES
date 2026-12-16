"use client";

import { useEffect, useId, useRef, useState } from "react";
import { BookOpen, X } from "lucide-react";
import type { GlossaryTerm } from "@/lib/types";

interface TextSegment {
  text: string;
  term: GlossaryTerm | null;
}

function segmentTextWithGlossary(
  text: string,
  glossary: GlossaryTerm[]
): TextSegment[] {
  if (!glossary.length || !text) {
    return [{ text, term: null }];
  }

  // Build candidate matches sorted by earliest index, then longest match
  const candidates: { start: number; end: number; term: GlossaryTerm }[] = [];

  for (const entry of glossary) {
    for (const alias of entry.aliases) {
      if (!alias) continue;
      if (/^[A-Za-z0-9\s-]+$/.test(alias)) {
        const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const re = new RegExp(`\\b${escaped}\\b`, "gi");
        let match: RegExpExecArray | null;
        while ((match = re.exec(text)) !== null) {
          candidates.push({
            start: match.index,
            end: match.index + match[0].length,
            term: entry,
          });
        }
      } else {
        let from = 0;
        while (from < text.length) {
          const idx = text.indexOf(alias, from);
          if (idx === -1) break;
          candidates.push({
            start: idx,
            end: idx + alias.length,
            term: entry,
          });
          from = idx + alias.length;
        }
      }
    }
  }

  if (candidates.length === 0) {
    return [{ text, term: null }];
  }

  candidates.sort((a, b) => a.start - b.start || b.end - a.end);

  const segments: TextSegment[] = [];
  let cursor = 0;

  for (const cand of candidates) {
    if (cand.start < cursor) continue;
    if (cand.start > cursor) {
      segments.push({ text: text.slice(cursor, cand.start), term: null });
    }
    segments.push({
      text: text.slice(cand.start, cand.end),
      term: cand.term,
    });
    cursor = cand.end;
  }

  if (cursor < text.length) {
    segments.push({ text: text.slice(cursor), term: null });
  }

  return segments;
}

export function MalayalamTextWithGlossary({
  text,
  glossary,
  className = "",
}: {
  text: string;
  glossary: GlossaryTerm[];
  className?: string;
}) {
  const [activeTerm, setActiveTerm] = useState<GlossaryTerm | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const headingId = useId();
  const segments = segmentTextWithGlossary(text, glossary);

  useEffect(() => {
    if (!activeTerm) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setActiveTerm(null);
        triggerRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeTerm]);

  function handleClose() {
    setActiveTerm(null);
    triggerRef.current?.focus();
  }

  return (
    <div className="space-y-2">
      <p
        lang="ml"
        className={`whitespace-pre-line break-words text-ml-body font-medium text-slate-900 sm:text-lg ${className}`}
      >
        {segments.map((seg, idx) =>
          seg.term ? (
            <button
              key={idx}
              type="button"
              onClick={(e) => {
                triggerRef.current = e.currentTarget;
                setActiveTerm(seg.term);
              }}
              className="relative inline underline decoration-teal-600 decoration-dotted underline-offset-4 before:absolute before:inset-x-0 before:top-1/2 before:h-[44px] before:-translate-y-1/2 before:content-[''] hover:bg-teal-50 hover:text-teal-900"
              title={`Glossary: ${seg.term.term}`}
            >
              {seg.text}
            </button>
          ) : (
            <span key={idx}>{seg.text}</span>
          )
        )}
      </p>

      {activeTerm && (
        <div
          role="dialog"
          aria-modal="false"
          aria-labelledby={headingId}
          aria-label={`Glossary definition for ${activeTerm.term}`}
          className="rounded-lg border border-teal-200 bg-teal-50/90 p-3 text-sm text-slate-800 shadow-sm"
        >
          <div className="flex items-start justify-between gap-2">
            <div
              id={headingId}
              className="flex items-center gap-1.5 font-semibold text-teal-900"
            >
              <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span lang="en">{activeTerm.term}</span>
            </div>
            <button
              type="button"
              onClick={handleClose}
              aria-label="Close glossary definition"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded text-slate-600 hover:bg-[var(--bg-sidebar)]"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          <p lang="en" className="mt-1 text-helper text-slate-700 sm:text-sm">
            {activeTerm.en_definition}
          </p>
          <p lang="ml" className="mt-1.5 text-ml-body text-slate-800">
            {activeTerm.ml_definition}
          </p>
        </div>
      )}
    </div>
  );
}

