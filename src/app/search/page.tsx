"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { OPTION_INDEX_LABEL, OPTION_KEYS, TOPIC_LABELS } from "@/lib/labels";
import type { PublicQuestion } from "@/lib/types";

export default function SearchPage() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PublicQuestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      setSearchError(null);
      return;
    }

    const handle = window.setTimeout(async () => {
      setLoading(true);
      setSearchError(null);
      try {
        const res = await fetch(
          `/api/questions?q=${encodeURIComponent(trimmed)}`
        );
        if (!res.ok) {
          setSearchError("Unable to search questions right now. Please try again.");
          return;
        }
        const data = await res.json();
        setResults(data.questions ?? []);
      } catch {
        setSearchError("Network error while searching questions.");
      } finally {
        setLoading(false);
      }
    }, 180);

    return () => window.clearTimeout(handle);
  }, [query]);

  return (
    <div className="space-y-4">
      <section lang="en" className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <h1 className="text-xl font-bold text-slate-900">
          Search Questions &amp; Options
        </h1>
        <p className="mt-1 text-helper text-slate-600">
          Exact-character matching across Malayalam and English text. Does not
          normalize Unicode, transliterate, or treat characters with and without
          Zero-Width Joiner (ZWJ) as equal.
        </p>

        <label htmlFor="search-questions-input" className="sr-only">
          Search questions and options
        </label>
        <input
          id="search-questions-input"
          type="search"
          lang="ml"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search Malayalam or English terms (e.g. ULIP, NBFC, സറണ്ടര്‍, ക്ലെയിം)..."
          className="mt-3 min-h-[44px] w-full rounded-lg border border-[var(--border-input)] px-3 py-2 text-ml-body"
        />
      </section>

      {searchError ? (
        <div
          role="alert"
          lang="en"
          className="rounded-xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-900"
        >
          {searchError}
        </div>
      ) : loading ? (
        <div lang="en" aria-busy="true" className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-600">
          Searching...
        </div>
      ) : query.trim().length === 0 ? (
        <div lang="en" className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
          Enter a Malayalam word, English acronym (such as <code>ULIP</code>,{" "}
          <code>NBFC</code>, or <code>SEBI</code>), or phrase to search across
          question stems and all four options in the 278-question pool.
        </div>
      ) : results.length === 0 ? (
        <div lang="en" className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-600">
          No matching questions found for &ldquo;{query.trim()}&rdquo;.
        </div>
      ) : (
        <div className="space-y-3">
          <p lang="en" className="text-helper font-medium text-slate-600 tabular-nums">
            {results.length} matching question
            {results.length === 1 ? "" : "s"}
          </p>
          {results.map((q) => (
            <article
              key={q.id}
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <div lang="en" className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-helper">
                  <span className="rounded bg-slate-900 px-2 py-0.5 font-bold text-white tabular-nums">
                    {q.id}
                  </span>
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-slate-700 tabular-nums">
                    Page {q.source_page}
                  </span>
                  <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-2 py-0.5 text-[var(--text-primary)]">
                    {TOPIC_LABELS[q.topic]}
                  </span>
                </div>
                <Link
                  href={`/practice?id=${q.id}`}
                  className="inline-flex min-h-[44px] items-center rounded-md bg-[var(--action)] px-3 py-2 text-helper font-semibold text-[var(--action-text)] hover:bg-[var(--action-hover)]"
                >
                  Open in Practice
                </Link>
              </div>

              <p lang="ml" className="mt-2 whitespace-pre-line text-ml-body text-slate-900">
                {q.question_ml}
              </p>

              <div className="mt-2 grid grid-cols-1 gap-1 text-ml-body text-slate-700 sm:grid-cols-2">
                {OPTION_KEYS.map((k) => (
                  <p key={k} className="text-ml-body">
                    <strong lang="en" className="font-sans text-body font-semibold tabular-nums">
                      {OPTION_INDEX_LABEL[k]}:
                    </strong>{" "}
                    <span lang="ml" className="text-ml-body">
                      {q.options[k]}
                    </span>
                  </p>
                ))}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

