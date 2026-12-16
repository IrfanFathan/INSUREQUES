"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { QuestionCard } from "@/components/QuestionCard";
import { ALL_TOPICS, TOPIC_LABELS } from "@/lib/labels";
import type { GlossaryTerm, PublicQuestion, TopicId } from "@/lib/types";

type PracticeMode = "sequential" | "random" | "range" | "saved";

function PracticeContent() {
  const searchParams = useSearchParams();
  const initialId = searchParams.get("id");
  const initialMode =
    (searchParams.get("mode") as PracticeMode) ||
    (searchParams.get("saved") === "1" ? "saved" : "sequential");

  const [mode, setMode] = useState<PracticeMode>(initialMode);
  const [rangeStart, setRangeStart] = useState<number>(1);
  const [rangeEnd, setRangeEnd] = useState<number>(50);
  const [topic, setTopic] = useState<TopicId | "all" | "unsure">("all");
  const [questions, setQuestions] = useState<PublicQuestion[]>([]);
  const [glossary, setGlossary] = useState<GlossaryTerm[]>([]);
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadQuestions = useCallback(
    async (
      targetMode: PracticeMode,
      startVal: number,
      endVal: number,
      topicVal: TopicId | "all" | "unsure",
      jumpToId?: string | null
    ) => {
      setLoading(true);
      setLoadError(null);
      const params = new URLSearchParams();
      params.set("mode", targetMode === "random" ? "random" : "sequential");
      if (targetMode === "range") {
        params.set("start", String(startVal));
        params.set("end", String(endVal));
      }
      if (targetMode === "saved") {
        params.set("saved", "1");
      }
      if (topicVal !== "all") {
        params.set("topic", topicVal);
      }

      try {
        const res = await fetch(`/api/questions?${params.toString()}`);
        if (!res.ok) {
          setLoadError("Unable to load questions. Please try again.");
          return;
        }
        const data = await res.json();
        const list: PublicQuestion[] = data.questions ?? [];
        setQuestions(list);
        if (jumpToId) {
          const foundIdx = list.findIndex(
            (q) => q.id.toUpperCase() === jumpToId.toUpperCase()
          );
          setIndex(foundIdx >= 0 ? foundIdx : 0);
        } else {
          setIndex(0);
        }
      } catch {
        setLoadError("Network error while loading questions.");
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    fetch("/api/glossary")
      .then((r) => r.json())
      .then((d) => setGlossary(d.terms ?? []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    void loadQuestions(mode, rangeStart, rangeEnd, topic, initialId);
  }, [mode, topic, initialId, loadQuestions, rangeStart, rangeEnd]);

  const currentQuestion = questions[index] ?? null;

  return (
    <div className="space-y-4 pb-24 sm:pb-0">
      <div lang="en" className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-lg font-bold text-slate-900 sm:text-xl">
            Practice Mode
          </h1>
          <span className="text-helper font-medium text-slate-600 tabular-nums">
            {questions.length} question{questions.length === 1 ? "" : "s"} in
            pool
          </span>
        </div>

        {/* Mode & filter controls */}
        <div className="mt-3 flex flex-wrap gap-2">
          {(
            [
              { id: "sequential", label: "Sequential" },
              { id: "random", label: "Random" },
              { id: "range", label: "By Range" },
              { id: "saved", label: "Saved" },
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              aria-pressed={mode === m.id}
              onClick={() => setMode(m.id)}
              className={`min-h-[44px] rounded-lg border px-3 py-2 text-helper font-semibold sm:text-sm ${
                mode === m.id
                  ? "border-teal-700 bg-teal-700 text-white"
                  : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="mt-3 flex flex-wrap items-end gap-3">
          {mode === "range" && (
            <div className="flex items-center gap-2">
              <label className="text-helper font-medium text-slate-700">
                From
                <input
                  type="number"
                  min={1}
                  max={280}
                  value={rangeStart}
                  onChange={(e) =>
                    setRangeStart(
                      Math.max(1, Math.min(280, Number(e.target.value) || 1))
                    )
                  }
                  className="ml-1.5 min-h-[44px] w-16 rounded-md border border-slate-300 px-2 py-2 text-sm tabular-nums"
                />
              </label>
              <label className="text-helper font-medium text-slate-700">
                To
                <input
                  type="number"
                  min={1}
                  max={280}
                  value={rangeEnd}
                  onChange={(e) =>
                    setRangeEnd(
                      Math.max(1, Math.min(280, Number(e.target.value) || 280))
                    )
                  }
                  className="ml-1.5 min-h-[44px] w-16 rounded-md border border-slate-300 px-2 py-2 text-sm tabular-nums"
                />
              </label>
            </div>
          )}

          <label className="text-helper font-medium text-slate-700">
            Topic
            <select
              value={topic}
              onChange={(e) =>
                setTopic(e.target.value as TopicId | "all" | "unsure")
              }
              className="ml-1.5 min-h-[44px] rounded-md border border-slate-300 bg-white px-2.5 py-2 text-helper sm:text-sm"
            >
              <option value="all">All Topics</option>
              {ALL_TOPICS.map((t) => (
                <option key={t} value={t}>
                  {TOPIC_LABELS[t]}
                </option>
              ))}
              <option value="unsure">Unsure topic tags</option>
            </select>
          </label>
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
            onClick={() =>
              void loadQuestions(mode, rangeStart, rangeEnd, topic, initialId)
            }
            className="min-h-[44px] rounded-lg bg-rose-700 px-4 py-2 text-helper font-semibold text-white hover:bg-rose-800"
          >
            Retry
          </button>
        </div>
      ) : loading ? (
        <div lang="en" aria-busy="true" className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
          Loading questions...
        </div>
      ) : !currentQuestion ? (
        <div lang="en" className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
          No questions match this filter.{" "}
          {mode === "saved" && "Star questions during practice to build your Saved list."}
        </div>
      ) : (
        <>
          <div
            lang="en"
            className="flex items-center justify-between gap-2 text-helper font-medium text-slate-600 sm:text-sm"
          >
            <span className="tabular-nums">
              Question {index + 1} of {questions.length}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={index <= 0}
                onClick={() => setIndex((i) => Math.max(0, i - 1))}
                className="min-h-[44px] rounded-md border border-[var(--border-input)] bg-[var(--surface)] px-3 py-2 text-helper font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-sidebar)] disabled:cursor-not-allowed disabled:border-[var(--border-subtle)] disabled:bg-[var(--bg-app)] disabled:text-[var(--text-muted)]"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={index >= questions.length - 1}
                onClick={() =>
                  setIndex((i) => Math.min(questions.length - 1, i + 1))
                }
                className="min-h-[44px] rounded-md border border-[var(--border-input)] bg-[var(--surface)] px-3 py-2 text-helper font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-sidebar)] disabled:cursor-not-allowed disabled:border-[var(--border-subtle)] disabled:bg-[var(--bg-app)] disabled:text-[var(--text-muted)]"
              >
                Next
              </button>
            </div>
          </div>

          <QuestionCard
            question={currentQuestion}
            glossary={glossary}
            mode={mode === "saved" ? "saved" : "practice"}
            hasNext={index < questions.length - 1}
            onNext={() =>
              setIndex((i) => Math.min(questions.length - 1, i + 1))
            }
            onBookmarkChange={(qid, isSaved) => {
              setQuestions((prev) =>
                prev.map((q) =>
                  q.id === qid ? { ...q, bookmarked: isSaved } : q
                )
              );
            }}
          />
        </>
      )}
    </div>
  );
}

export default function PracticePage() {
  return (
    <Suspense
      fallback={
        <div lang="en" className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
          Loading practice...
        </div>
      }
    >
      <PracticeContent />
    </Suspense>
  );
}

