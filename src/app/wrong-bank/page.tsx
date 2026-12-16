"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { BookOpen, Columns2, Eye, Repeat } from "lucide-react";
import { QuestionCard } from "@/components/QuestionCard";
import { MISTAKE_TAGS, OPTION_INDEX_LABEL } from "@/lib/labels";
import type {
  GlossaryTerm,
  MistakeTag,
  OptionKey,
  PublicQuestion,
} from "@/lib/types";

interface WrongBankItem {
  question: PublicQuestion;
  consecutiveCorrect: number;
  intervalDays: number;
  nextReviewAt: string;
  dueNow: boolean;
  lastWrongAt: string;
  lastMistakeTag: MistakeTag | null;
  lastSelectedOption: OptionKey | null;
  confusedPair: {
    first: { key: OptionKey; text: string };
    second: { key: OptionKey; text: string };
  } | null;
  glossaryMatches: GlossaryTerm[];
  pageImageUrl: string;
}

export default function WrongBankPage() {
  const [items, setItems] = useState<WrongBankItem[]>([]);
  const [glossary, setGlossary] = useState<GlossaryTerm[]>([]);
  const [filterDue, setFilterDue] = useState(false);
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadBank = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [bankRes, glossRes] = await Promise.all([
        fetch("/api/wrong-bank"),
        fetch("/api/glossary"),
      ]);
      if (!bankRes.ok || !glossRes.ok) {
        setLoadError("Unable to load Wrong-Answer Bank. Please try again.");
        return;
      }
      const bankData = await bankRes.json();
      const glossData = await glossRes.json();
      setItems(bankData.items ?? []);
      setGlossary(glossData.terms ?? []);
    } catch {
      setLoadError("Network error while loading Wrong-Answer Bank.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBank();
  }, [loadBank]);

  const visibleItems = filterDue ? items.filter((i) => i.dueNow) : items;
  const current = visibleItems[index] ?? null;

  const mistakeLabel = (tag: MistakeTag | null) =>
    MISTAKE_TAGS.find((t) => t.value === tag)?.label ?? "Untagged mistake";

  return (
    <div className="space-y-4 pb-24 sm:pb-0">
      <div lang="en" className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Repeat className="h-4 w-4 text-rose-700" aria-hidden="true" />
            <h1 className="text-lg font-bold text-slate-900 sm:text-xl">
              Wrong-Answer Bank &amp; Mistake Review Queue
            </h1>
          </div>
          <span className="text-helper font-medium text-slate-600 tabular-nums">
            {items.length} in bank ({items.filter((i) => i.dueNow).length} due
            now)
          </span>
        </div>

        <p className="mt-1 text-helper text-slate-600">
          Spaced repetition schedule: 1, 3, 7, 14 days. A question leaves the
          bank after 2 correct reviews in a row.
        </p>

        <div className="mt-3 flex gap-2">
          <button
            type="button"
            aria-pressed={!filterDue}
            onClick={() => {
              setFilterDue(false);
              setIndex(0);
            }}
            className={`min-h-[44px] rounded-lg border px-3 py-2 text-helper font-semibold transition-colors duration-150 ease-[var(--ease-standard)] motion-reduce:transition-none tabular-nums ${
              !filterDue
                ? "border-[var(--action)] bg-[var(--action)] text-[var(--action-text)] hover:bg-[var(--action-hover)]"
                : "border-[var(--border-input)] bg-[var(--surface)] text-[var(--text-primary)] hover:bg-[var(--bg-sidebar)]"
            }`}
          >
            All in bank ({items.length})
          </button>
          <button
            type="button"
            aria-pressed={filterDue}
            onClick={() => {
              setFilterDue(true);
              setIndex(0);
            }}
            className={`min-h-[44px] rounded-lg border px-3 py-2 text-helper font-semibold transition-colors duration-150 ease-[var(--ease-standard)] motion-reduce:transition-none tabular-nums ${
              filterDue
                ? "border-[var(--action)] bg-[var(--action)] text-[var(--action-text)] hover:bg-[var(--action-hover)]"
                : "border-[var(--border-input)] bg-[var(--surface)] text-[var(--text-primary)] hover:bg-[var(--bg-sidebar)]"
            }`}
          >
            Due now ({items.filter((i) => i.dueNow).length})
          </button>
        </div>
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
            onClick={() => void loadBank()}
            className="min-h-[44px] rounded-lg bg-rose-700 px-4 py-2 text-helper font-semibold text-white hover:bg-rose-800"
          >
            Retry
          </button>
        </div>
      ) : loading ? (
        <div lang="en" aria-busy="true" className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
          Loading wrong-answer bank...
        </div>
      ) : !current ? (
        <div lang="en" className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
          {items.length === 0 && (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src="/brand/welcome-empty.webp"
              srcSet="/brand/welcome-empty-400.webp 400w, /brand/welcome-empty.webp 1152w"
              sizes="(max-width: 640px) 220px, 280px"
              alt=""
              aria-hidden="true"
              className="mx-auto mb-4 h-auto w-56 rounded-lg object-contain"
            />
          )}
          <p>
            {filterDue
              ? "No reviews due right now. Switch to 'All in bank' to practice ahead."
              : "Your wrong-answer bank is empty!"}
          </p>
          <div className="mt-4 flex justify-center">
            {filterDue && items.length > 0 ? (
              <button
                type="button"
                onClick={() => {
                  setFilterDue(false);
                  setIndex(0);
                }}
                className="min-h-[44px] rounded-lg bg-[var(--action)] px-4 py-2 text-helper font-semibold text-[var(--action-text)] hover:bg-[var(--action-hover)]"
              >
                View all in bank
              </button>
            ) : (
              <Link
                href="/practice"
                className="inline-flex min-h-[44px] items-center rounded-lg bg-[var(--action)] px-4 py-2 text-helper font-semibold text-[var(--action-text)] hover:bg-[var(--action-hover)]"
              >
                Go to Practice
              </Link>
            )}
          </div>
        </div>
      ) : (
        <>
          <div lang="en" className="flex flex-wrap items-center justify-between gap-2 text-helper text-slate-600 tabular-nums">
            <span>
              Review {index + 1} of {visibleItems.length} • Interval:{" "}
              <strong>{current.intervalDays}d</strong> • Streak:{" "}
              <strong>{current.consecutiveCorrect}/2</strong>
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={index <= 0}
                onClick={() => setIndex((i) => Math.max(0, i - 1))}
                className="min-h-[44px] rounded-md border border-[var(--border-input)] bg-[var(--surface)] px-3 py-2 font-semibold text-[var(--text-primary)] disabled:cursor-not-allowed disabled:border-[var(--border-subtle)] disabled:bg-[var(--bg-app)] disabled:text-[var(--text-muted)]"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={index >= visibleItems.length - 1}
                onClick={() =>
                  setIndex((i) => Math.min(visibleItems.length - 1, i + 1))
                }
                className="min-h-[44px] rounded-md border border-[var(--border-input)] bg-[var(--surface)] px-3 py-2 font-semibold text-[var(--text-primary)] disabled:cursor-not-allowed disabled:border-[var(--border-subtle)] disabled:bg-[var(--bg-app)] disabled:text-[var(--text-muted)]"
              >
                Next
              </button>
            </div>
          </div>

          {/* Mistake Review Fix Prompt */}
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
            <div lang="en" className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-helper font-bold uppercase tracking-wide text-amber-900">
                Mistake Tag: {mistakeLabel(current.lastMistakeTag)}
              </span>
              <span className="text-helper text-amber-800 tabular-nums">
                {current.dueNow
                  ? "Due for review now"
                  : `Scheduled: ${new Date(current.nextReviewAt).toLocaleDateString()}`}
              </span>
            </div>

            {current.lastMistakeTag === "misread" && (
              <div lang="en" className="mt-3 space-y-2">
                <p className="flex items-center gap-1.5 text-helper font-semibold text-slate-800">
                  <Eye className="h-4 w-4 text-amber-700" aria-hidden="true" />
                  <span>
                    Fix prompt (Misread): inspect the original source page row
                    carefully before answering again.
                  </span>
                </p>
                <div className="overflow-x-auto rounded border border-amber-200 bg-white">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={current.pageImageUrl}
                    alt={`Source row for ${current.question.id}`}
                    className="h-auto w-full max-w-full"
                  />
                </div>
              </div>
            )}

            {current.lastMistakeTag === "confused_options" &&
              current.confusedPair && (
                <div className="mt-3 space-y-2">
                  <p lang="en" className="flex items-center gap-1.5 text-helper font-semibold text-slate-800">
                    <Columns2
                      className="h-4 w-4 text-amber-700"
                      aria-hidden="true"
                    />
                    <span>
                      Fix prompt (Confused two options): compare these two
                      options side by side carefully.
                    </span>
                  </p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {[current.confusedPair.first, current.confusedPair.second].map(
                      (opt) => (
                        <div
                          key={opt.key}
                          className="rounded-lg border border-amber-200 bg-white p-2.5 text-sm"
                        >
                          <p lang="en" className="text-helper font-bold text-slate-600 tabular-nums">
                            Option {OPTION_INDEX_LABEL[opt.key]} (
                            {opt.key.toUpperCase()})
                          </p>
                          <p lang="ml" className="mt-1 text-ml-body text-slate-900">
                            {opt.text}
                          </p>
                        </div>
                      )
                    )}
                  </div>
                </div>
              )}

            {current.lastMistakeTag === "didnt_know" && (
              <div className="mt-3 space-y-2">
                <p lang="en" className="flex items-center gap-1.5 text-helper font-semibold text-slate-800">
                  <BookOpen
                    className="h-4 w-4 text-amber-700"
                    aria-hidden="true"
                  />
                  <span>
                    Fix prompt (Didn&apos;t know it): review the key glossary
                    terms in this question.
                  </span>
                </p>
                {current.glossaryMatches.length > 0 ? (
                  <div className="space-y-1.5">
                    {current.glossaryMatches.map((term) => (
                      <div
                        key={term.id}
                        className="rounded-lg border border-amber-200 bg-white p-2.5 text-helper"
                      >
                        <p lang="en" className="font-bold text-teal-900">{term.term}</p>
                        <p lang="en" className="mt-0.5 text-slate-700">
                          {term.en_definition}
                        </p>
                        <p lang="ml" className="mt-0.5 text-ml-body text-slate-800">
                          {term.ml_definition}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p lang="en" className="text-helper text-slate-700">
                    No glossary terms matched automatically — check the{" "}
                    <a href="/glossary" className="underline">
                      full Glossary
                    </a>{" "}
                    if needed.
                  </p>
                )}
              </div>
            )}

            {(!current.lastMistakeTag ||
              current.lastMistakeTag === "careless") && (
              <p lang="en" className="mt-2 text-helper text-slate-700">
                Fix prompt: read all four options completely before submitting
                your review attempt.
              </p>
            )}
          </div>

          <QuestionCard
            question={current.question}
            glossary={glossary}
            mode="wrong_bank"
            hasNext={index < visibleItems.length - 1}
            onNext={() =>
              setIndex((i) => Math.min(visibleItems.length - 1, i + 1))
            }
          />
        </>
      )}
    </div>
  );
}

