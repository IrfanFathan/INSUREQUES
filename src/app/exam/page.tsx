"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  Check,
  CircleDot,
  Printer,
  Timer,
  X,
} from "lucide-react";
import {
  ALL_TOPICS,
  OPTION_INDEX_LABEL,
  OPTION_KEYS,
  TOPIC_LABELS,
} from "@/lib/labels";
import { shouldAutoSubmitExam } from "@/lib/exam-timer";
import { formatLocalDate } from "@/lib/streak";
import type { OptionKey, PublicQuestion, TopicId } from "@/lib/types";
import type { ExamSubmitResult } from "@/lib/exam";

export default function ExamPage() {
  const [questionCount, setQuestionCount] = useState<25 | 50 | 100>(25);
  const [timeLimitMinutes, setTimeLimitMinutes] = useState<number>(30);
  const [topic, setTopic] = useState<TopicId | "all">("all");

  const [examId, setExamId] = useState<string | null>(null);
  const [questions, setQuestions] = useState<PublicQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, OptionKey | null>>({});
  const [currentIdx, setCurrentIdx] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);
  const [totalSeconds, setTotalSeconds] = useState<number>(0);
  const [result, setResult] = useState<ExamSubmitResult | null>(null);
  const [starting, setStarting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [startError, setStartError] = useState<string | null>(null);

  async function startExam() {
    setStarting(true);
    setResult(null);
    setStartError(null);
    setSubmitError(null);
    try {
      const res = await fetch("/api/exams", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questionCount, timeLimitMinutes, topic }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStartError(data.error ?? "Failed to start exam. Please try again.");
        return;
      }
      const secs = (data.exam.timeLimitMinutes ?? timeLimitMinutes) * 60;
      setExamId(data.exam.id);
      setQuestions(data.questions ?? []);
      setAnswers({});
      setCurrentIdx(0);
      setTotalSeconds(secs);
      setSecondsLeft(secs);
    } catch {
      setStartError("Network error while creating exam. Please try again.");
    } finally {
      setStarting(false);
    }
  }

  async function finishExam() {
    if (!examId || submitting || result) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const elapsed = Math.max(1, totalSeconds - secondsLeft);
      const res = await fetch(`/api/exams/${examId}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          answers,
          elapsedSeconds: elapsed,
          localDate: formatLocalDate(),
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setSubmitError(
          (data as { error?: string }).error ??
            "Failed to submit exam. Please retry."
        );
        return;
      }
      setResult(await res.json());
    } catch {
      setSubmitError(
        "Could not reach server to grade exam. Check your connection and retry."
      );
    } finally {
      setSubmitting(false);
    }
  }

  // Countdown timer
  useEffect(() => {
    if (!examId || result || submitError || submitting) return;
    if (
      shouldAutoSubmitExam({
        examId,
        hasResult: Boolean(result),
        submitError,
        submitting,
        secondsLeft,
      })
    ) {
      void finishExam();
      return;
    }
    const timer = window.setInterval(() => {
      setSecondsLeft((s) => Math.max(0, s - 1));
    }, 1000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [examId, result, secondsLeft, submitError, submitting]);

  const formatTimer = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    return `${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
  };

  if (result) {
    return (
      <div className="space-y-5">
        <section lang="en" className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h1 className="text-xl font-bold text-slate-900">Exam Results</h1>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-lg bg-slate-50 p-3">
              <p className="text-helper text-slate-600">Score</p>
              <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
                {result.score} / {result.total}
              </p>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <p className="text-helper text-slate-600">Accuracy</p>
              <p className="mt-1 text-2xl font-bold text-[var(--success)] tabular-nums">
                {result.accuracyPct}%
              </p>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <p className="text-helper text-slate-600">Time / Question</p>
              <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
                {result.secondsPerQuestion}s
              </p>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <p className="text-helper text-slate-600">Wrong / Skipped</p>
              <p className="mt-1 text-2xl font-bold text-rose-700 tabular-nums">
                {result.wrongQuestions.length}
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setExamId(null);
                setResult(null);
              }}
              className="min-h-[44px] rounded-lg bg-[var(--action)] px-4 py-2 text-sm font-semibold text-[var(--action-text)] hover:bg-[var(--action-hover)]"
            >
              Start Another Exam
            </button>
            <Link
              href="/wrong-bank"
              className="inline-flex min-h-[44px] items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
            >
              Open Wrong-Answer Bank
            </Link>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 lang="en" className="text-base font-bold text-slate-900 tabular-nums">
            Wrong &amp; Unanswered Questions ({result.wrongQuestions.length})
          </h2>
          {result.wrongQuestions.length === 0 ? (
            <p lang="en" className="mt-2 flex items-center gap-1.5 text-sm text-emerald-700">
              <Check className="h-4 w-4" aria-hidden="true" />
              <span>Perfect score! Zero missed questions.</span>
            </p>
          ) : (
            <ul className="mt-3 space-y-3">
              {result.wrongQuestions.map((wq) => (
                <li
                  key={wq.questionId}
                  className="rounded-lg border border-rose-200 bg-rose-50/30 p-3"
                >
                  <div lang="en" className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-helper font-semibold tabular-nums">
                      <X
                        className="h-4 w-4 text-rose-700"
                        aria-hidden="true"
                      />
                      <span>
                        {wq.questionId} (Page {wq.sourcePage})
                      </span>
                    </div>
                    <Link
                      href={`/practice?id=${wq.questionId}`}
                      className="inline-flex min-h-[44px] items-center rounded-md bg-slate-900 px-3 py-2 text-helper font-semibold text-white hover:bg-slate-800"
                    >
                      Review Question
                    </Link>
                  </div>

                  <p lang="ml" className="mt-2 text-ml-body text-slate-900">
                    {wq.questionMl}
                  </p>

                  <div lang="en" className="mt-2 space-y-1 text-helper">
                    <p className="text-rose-800">
                      Your answer:{" "}
                      {wq.selectedOption ? (
                        <>
                          Option {OPTION_INDEX_LABEL[wq.selectedOption]} —{" "}
                          <span lang="ml" className="text-ml-body">
                            {wq.options[wq.selectedOption]}
                          </span>
                        </>
                      ) : (
                        "Unanswered"
                      )}
                    </p>
                    <p className="font-semibold text-emerald-800">
                      Correct answer: Option{" "}
                      {OPTION_INDEX_LABEL[wq.correctOption]} —{" "}
                      <span lang="ml" className="text-ml-body">
                        {wq.options[wq.correctOption]}
                      </span>
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    );
  }

  if (!examId) {
    return (
      <section lang="en" className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <h1 className="text-xl font-bold text-slate-900">Timed Mock Exam</h1>
        <p className="mt-1 text-sm text-slate-600">
          No feedback is shown until you submit the exam. Excludes Q131 and
          Q276 automatically.
        </p>

        <div className="mt-5 space-y-4">
          <div>
            <span className="block text-helper font-semibold uppercase tracking-wide text-slate-700">
              Number of questions
            </span>
            <div className="mt-2 flex flex-wrap gap-2">
              {([25, 50, 100] as const).map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  aria-pressed={questionCount === cnt}
                  onClick={() => {
                    setQuestionCount(cnt);
                    setTimeLimitMinutes(cnt === 25 ? 30 : cnt === 50 ? 60 : 120);
                  }}
                  className={`min-h-[44px] rounded-lg border px-4 py-2 text-sm font-semibold transition-colors duration-150 ease-[var(--ease-standard)] motion-reduce:transition-none tabular-nums ${
                    questionCount === cnt
                      ? "border-[var(--action)] bg-[var(--action)] text-[var(--action-text)] hover:bg-[var(--action-hover)]"
                      : "border-[var(--border-input)] bg-[var(--surface)] text-[var(--text-primary)] hover:bg-[var(--bg-sidebar)]"
                  }`}
                >
                  {cnt} Questions
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block text-helper font-semibold uppercase tracking-wide text-slate-700">
              Time limit (minutes)
              <input
                type="number"
                min={5}
                max={240}
                value={timeLimitMinutes}
                onChange={(e) =>
                  setTimeLimitMinutes(
                    Math.max(5, Math.min(240, Number(e.target.value) || 30))
                  )
                }
                className="mt-1.5 block min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal text-slate-900 tabular-nums"
              />
            </label>

            <label className="block text-helper font-semibold uppercase tracking-wide text-slate-700">
              Topic focus
              <select
                value={topic}
                onChange={(e) => setTopic(e.target.value as TopicId | "all")}
                className="mt-1.5 block min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal text-slate-900"
              >
                <option value="all">All Topics (278 questions)</option>
                {ALL_TOPICS.map((t) => (
                  <option key={t} value={t}>
                    {TOPIC_LABELS[t]}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {startError && (
            <p role="alert" className="text-sm font-medium text-rose-700">
              {startError}
            </p>
          )}
          <button
            type="button"
            disabled={starting}
            onClick={startExam}
            className="min-h-[44px] rounded-lg border border-transparent bg-[var(--action)] px-6 py-2.5 text-sm font-semibold text-[var(--action-text)] hover:bg-[var(--action-hover)] disabled:cursor-not-allowed disabled:border-[var(--border-subtle)] disabled:bg-[var(--bg-app)] disabled:text-[var(--text-muted)]"
          >
            {starting ? "Generating Exam..." : "Start Timed Exam"}
          </button>
        </div>
      </section>
    );
  }

  const currentQ = questions[currentIdx];
  const answeredCount = Object.values(answers).filter(Boolean).length;

  return (
    <div className="space-y-4">
      <div
        lang="en"
        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
      >
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-2.5 py-1 text-sm font-bold text-white tabular-nums">
            <Timer className="h-4 w-4" aria-hidden="true" />
            <span>{formatTimer(secondsLeft)}</span>
          </span>
          <span className="text-helper font-medium text-slate-700 tabular-nums sm:text-sm">
            Answered {answeredCount} / {questions.length}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/exam/${examId}/print`}
            target="_blank"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-helper font-semibold text-slate-800 hover:bg-slate-50"
          >
            <Printer className="h-5 w-5" aria-hidden="true" />
            <span>Print Paper</span>
          </Link>
          <button
            type="button"
            disabled={submitting}
            onClick={finishExam}
            className="min-h-[44px] rounded-md border border-transparent bg-[var(--action)] px-4 py-2 text-helper font-semibold text-[var(--action-text)] hover:bg-[var(--action-hover)] disabled:cursor-not-allowed disabled:border-[var(--border-subtle)] disabled:bg-[var(--bg-app)] disabled:text-[var(--text-muted)]"
          >
            {submitting ? "Submitting..." : "Finish & Grade"}
          </button>
        </div>
      </div>

      {submitError && (
        <div
          role="alert"
          lang="en"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-300 bg-rose-50 p-3 text-sm text-rose-900"
        >
          <span>{submitError}</span>
          <button
            type="button"
            onClick={finishExam}
            disabled={submitting}
            className="min-h-[44px] rounded-md bg-rose-700 px-3 py-1.5 text-helper font-semibold text-white hover:bg-rose-800"
          >
            {submitting ? "Retrying..." : "Retry Submit"}
          </button>
        </div>
      )}

      {currentQ && (
        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
          <div lang="en" className="flex items-center justify-between text-helper text-slate-600 tabular-nums">
            <span>
              Question {currentIdx + 1} of {questions.length} ({currentQ.id})
            </span>
            <span>Page {currentQ.source_page}</span>
          </div>

          <p
            lang="ml"
            className="mt-3 whitespace-pre-line break-words text-ml-body font-medium text-slate-900 sm:text-lg"
          >
            {currentQ.question_ml}
          </p>

          <div className="mt-4 space-y-2.5">
            {OPTION_KEYS.map((key) => {
              const isSelected = answers[currentQ.id] === key;
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() =>
                    setAnswers((prev) => ({ ...prev, [currentQ.id]: key }))
                  }
                  className={`flex min-h-[48px] w-full items-start justify-between gap-2 rounded-lg p-3 text-left transition-colors duration-150 ease-[var(--ease-standard)] motion-reduce:transition-none ${
                    isSelected
                      ? "border-2 border-[var(--action)] bg-[var(--bg-sidebar)] font-medium text-[var(--text-primary)]"
                      : "border border-[var(--border-input)] bg-[var(--surface)] text-[var(--text-primary)] hover:bg-[var(--bg-sidebar)]"
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-start gap-2.5">
                    <span
                      lang="en"
                      className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded border border-current text-helper font-bold tabular-nums"
                    >
                      {OPTION_INDEX_LABEL[key]}
                    </span>
                    <span
                      lang="ml"
                      className="min-w-0 flex-1 whitespace-pre-line break-words text-ml-body"
                    >
                      {currentQ.options[key]}
                    </span>
                  </div>
                  {isSelected && (
                    <span lang="en" className="mt-0.5 flex shrink-0 items-center gap-1 text-helper font-semibold">
                      <CircleDot className="h-5 w-5" aria-hidden="true" />
                      <span>Selected</span>
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div lang="en" className="mt-5 flex items-center justify-between">
            <button
              type="button"
              disabled={currentIdx <= 0}
              onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
              className="min-h-[44px] rounded-md border border-[var(--border-input)] bg-[var(--surface)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] disabled:cursor-not-allowed disabled:border-[var(--border-subtle)] disabled:bg-[var(--bg-app)] disabled:text-[var(--text-muted)]"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={currentIdx >= questions.length - 1}
              onClick={() =>
                setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))
              }
              className="min-h-[44px] rounded-md bg-[var(--action)] px-4 py-2 text-sm font-semibold text-[var(--action-text)] disabled:cursor-not-allowed disabled:border disabled:border-[var(--border-subtle)] disabled:bg-[var(--bg-app)] disabled:text-[var(--text-muted)]"
            >
              Next
            </button>
          </div>
        </section>
      )}

      {/* Question palette */}
      <div lang="en" className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
        <p className="mb-2 text-helper font-semibold text-slate-600">
          Jump to question
        </p>
        <div className="flex flex-wrap gap-1.5">
          {questions.map((q, idx) => {
            const answered = Boolean(answers[q.id]);
            const active = idx === currentIdx;
            const flagged = Boolean(q.needs_review);
            const stateLabel = `Question ${idx + 1}, ${answered ? "answered" : "unanswered"}, ${flagged ? "flagged" : "not flagged"}`;
            return (
              <button
                key={q.id}
                type="button"
                aria-label={stateLabel}
                aria-current={active ? "true" : undefined}
                onClick={() => setCurrentIdx(idx)}
                className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-0.5 rounded px-1.5 text-helper font-semibold tabular-nums transition-colors duration-150 ease-[var(--ease-standard)] motion-reduce:transition-none ${
                  active
                    ? "bg-[var(--action)] text-[var(--action-text)]"
                    : answered
                      ? "border border-[var(--success)] bg-[var(--success-soft)] text-[var(--success)]"
                      : "border border-[var(--border-input)] bg-[var(--surface)] text-[var(--text-primary)]"
                }`}
              >
                <span>{idx + 1}</span>
                {answered && (
                  <>
                    <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="sr-only">answered</span>
                  </>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

