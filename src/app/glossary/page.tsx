"use client";

import { useCallback, useEffect, useState } from "react";
import { BilingualText } from "@/components/BilingualText";
import type { GlossaryTerm } from "@/lib/types";

export default function GlossaryPage() {
  const [terms, setTerms] = useState<GlossaryTerm[]>([]);
  const [filter, setFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadGlossary = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetch("/api/glossary");
      if (!res.ok) {
        setLoadError("Unable to load glossary terms. Please try again.");
        return;
      }
      const data = await res.json();
      setTerms(data.terms ?? []);
    } catch {
      setLoadError("Network error while loading glossary.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadGlossary();
  }, [loadGlossary]);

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
        <h1 className="text-xl font-bold text-slate-900">
          Insurance Glossary
        </h1>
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

      {loadError ? (
        <div
          role="alert"
          lang="en"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-900"
        >
          <span>{loadError}</span>
          <button
            type="button"
            onClick={() => void loadGlossary()}
            className="min-h-[44px] rounded-lg bg-rose-700 px-4 py-2 text-helper font-semibold text-white hover:bg-rose-800"
          >
            Retry
          </button>
        </div>
      ) : loading ? (
        <div
          lang="en"
          aria-busy="true"
          className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600"
        >
          Loading glossary terms...
        </div>
      ) : visible.length === 0 ? (
        <div
          lang="en"
          className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600"
        >
          <p>
            {filter.trim()
              ? `No glossary terms match "${filter.trim()}".`
              : "No glossary terms available yet."}
          </p>
          {filter.trim() && (
            <button
              type="button"
              onClick={() => setFilter("")}
              className="mt-3 min-h-[44px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-helper font-semibold text-slate-800 hover:bg-slate-50"
            >
              Clear filter
            </button>
          )}
        </div>
      ) : (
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
      )}
    </div>
  );
}

