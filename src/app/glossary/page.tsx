"use client";

import { useEffect, useState } from "react";
import { BookOpen } from "lucide-react";
import { BilingualText } from "@/components/BilingualText";
import type { GlossaryTerm } from "@/lib/types";

export default function GlossaryPage() {
  const [terms, setTerms] = useState<GlossaryTerm[]>([]);
  const [filter, setFilter] = useState("");

  useEffect(() => {
    fetch("/api/glossary")
      .then((r) => r.json())
      .then((d) => setTerms(d.terms ?? []))
      .catch(() => {});
  }, []);

  const q = filter.trim().toLowerCase();
  const visible = q
    ? terms.filter(
        (t) =>
          t.term.toLowerCase().includes(q) ||
          t.en_definition.toLowerCase().includes(q) ||
          t.ml_definition.includes(filter.trim()) ||
          t.aliases.some((a) => a.toLowerCase().includes(q))
      )
    : terms;

  return (
    <div className="space-y-4">
      <div lang="en" className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center gap-2">
          <BookOpen className="h-5 w-5 text-teal-700" aria-hidden="true" />
          <h1 className="text-xl font-bold text-slate-900">
            Insurance Glossary
          </h1>
        </div>
        <p className="mt-1 text-helper text-slate-600">
          Key English and Malayalam insurance terms linked directly inside
          practice questions. Admins can edit terms in the Admin panel.
        </p>
        <label htmlFor="glossary-filter" className="sr-only">
          Filter glossary terms
        </label>
        <input
          id="glossary-filter"
          type="search"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Filter glossary terms (e.g. ULIP, NBFC, surrender)..."
          className="mt-3 min-h-[44px] w-full rounded-lg border border-[var(--color-border)] bg-white px-3 py-2 text-sm text-[var(--color-ink)]"
        />
      </div>

      <div className="space-y-3">
        {visible.map((term) => (
          <article
            key={term.id}
            className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
          >
            <h2 lang="en" className="text-base font-bold text-teal-900">
              {term.term}
            </h2>
            <p lang="en" className="mt-1 text-sm text-slate-700">
              {term.en_definition}
            </p>
            <p lang="ml" className="mt-1.5 text-ml-body text-slate-900">
              {term.ml_definition}
            </p>
            {term.aliases.length > 0 && (
              <p lang="en" className="mt-2 text-helper text-slate-500">
                Matched tokens:{" "}
                {term.aliases.map((alias, idx) => (
                  <span key={`${alias}-${idx}`}>
                    {idx > 0 && ", "}
                    <BilingualText text={alias} />
                  </span>
                ))}
              </p>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}

