"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  ArrowRight,
  Check,
  Flame,
  Layers,
  Repeat,
  Star,
  Target,
  Timer,
} from "lucide-react";
import type { ProgressReport } from "@/lib/progress";
import { formatLocalDate } from "@/lib/streak";

export default function HomePage() {
  const [report, setReport] = useState<ProgressReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [goalInput, setGoalInput] = useState("10");
  const [savingGoal, setSavingGoal] = useState(false);
  const [goalStatus, setGoalStatus] = useState<string | null>(null);
  const [goalError, setGoalError] = useState<string | null>(null);
  const [learnerName, setLearnerName] = useState<string | null>(null);

  useEffect(() => {
    try {
      setLearnerName(window.localStorage.getItem("insureques_learner_name"));
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const loadProgress = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const localDate = formatLocalDate();
      const res = await fetch(`/api/progress?localDate=${localDate}`);
      if (!res.ok) {
        setLoadError("Unable to load study progress. Please try again.");
        return;
      }
      const data: ProgressReport = await res.json();
      setReport(data);
      setGoalInput(String(data.streak.dailyGoal));
    } catch {
      setLoadError("Network error while loading study progress.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProgress();
  }, [loadProgress]);

  async function handleSaveGoal(e: React.FormEvent) {
    e.preventDefault();
    setSavingGoal(true);
    setGoalStatus(null);
    setGoalError(null);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dailyGoal: Number(goalInput) }),
      });
      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        setGoalError(errData.error ?? "Failed to update daily goal.");
        return;
      }
      await loadProgress();
      setGoalStatus("Daily target saved.");
    } catch {
      setGoalError("Network error while saving daily target.");
    } finally {
      setSavingGoal(false);
    }
  }

  return (
    <div lang="en" className="space-y-6">
      {loadError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-900"
        >
          <span>{loadError}</span>
          <button
            type="button"
            onClick={() => void loadProgress()}
            className="min-h-[44px] rounded-lg bg-rose-700 px-4 py-2 text-helper font-semibold text-white hover:bg-rose-800"
          >
            Retry
          </button>
        </div>
      )}

      <section
        aria-busy={loading}
        className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
              {learnerName
                ? `Malayalam Insurance Exam Prep — ${learnerName}`
                : "Malayalam Insurance Exam Prep"}
            </h1>
            <p className="text-helper text-slate-600">
              <Link href="/login" className="underline hover:text-slate-900">
                {learnerName
                  ? "Change local study nickname (stored on this device only)"
                  : "Set local study nickname (stored on this device only)"}
              </Link>
            </p>
            {loading || !report ? (
              <p className="max-w-xl text-sm text-slate-600">
                Loading your question pool and study progress...
              </p>
            ) : (
              <p className="max-w-xl text-sm text-slate-600">
                Practice{" "}
                <span className="font-semibold text-slate-900 tabular-nums">
                  {report.totalUsable}
                </span>{" "}
                verified Malayalam MCQs, review mistakes with spaced repetition,
                and sit timed mock exams.
              </p>
            )}
          </div>
          {loading || !report ? (
            <div
              aria-hidden="true"
              className="h-[44px] w-44 animate-pulse rounded-lg bg-slate-200 motion-reduce:animate-none"
            />
          ) : (
            <Link
              href={`/practice?id=${report.continueQuestionId}`}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-teal-800 tabular-nums"
            >
              <span>Continue ({report.continueQuestionId})</span>
              <ArrowRight className="h-5 w-5" aria-hidden="true" />
            </Link>
          )}
        </div>

        {/* Core metrics */}
        {loading || !report ? (
          <div
            aria-label="Loading progress metrics"
            className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4"
          >
            {[0, 1, 2, 3].map((slot) => (
              <div
                key={slot}
                className="rounded-lg border border-slate-200 bg-slate-50 p-3"
              >
                <div className="h-3.5 w-24 animate-pulse rounded bg-slate-200 motion-reduce:animate-none" />
                <div className="mt-2 h-7 w-16 animate-pulse rounded bg-slate-200 motion-reduce:animate-none" />
              </div>
            ))}
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <p className="text-helper font-medium text-slate-600">Usable Pool</p>
              <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
                {report.totalUsable}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <p className="text-helper font-medium text-slate-600">Attempted</p>
              <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
                {report.attemptedDistinct}
                <span className="ml-1 text-helper font-normal text-slate-500 tabular-nums">
                  / {report.totalUsable}
                </span>
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <p className="text-helper font-medium text-slate-600">Correct %</p>
              <p className="mt-1 text-2xl font-bold text-emerald-700 tabular-nums">
                {report.accuracyPct}%
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <p className="text-helper font-medium text-slate-600">
                Wrong-Answer Bank
              </p>
              <p className="mt-1 text-2xl font-bold text-rose-700 tabular-nums">
                {report.wrongBankCount}
                {report.dueWrongBankCount > 0 && (
                  <span className="ml-1.5 text-helper font-medium text-rose-600 tabular-nums">
                    ({report.dueWrongBankCount} due)
                  </span>
                )}
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Daily Goal & Streak */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Flame className="h-4 w-4 text-amber-600" aria-hidden="true" />
            <h2 className="text-base font-bold text-slate-900">
              Daily Goal &amp; Streak
            </h2>
          </div>

          <form onSubmit={handleSaveGoal} className="flex flex-wrap items-center gap-2">
            <label
              htmlFor="daily-goal-input"
              className="text-helper font-medium text-slate-700"
            >
              Daily target
            </label>
            <input
              id="daily-goal-input"
              type="number"
              min={1}
              max={278}
              value={goalInput}
              onChange={(e) => setGoalInput(e.target.value)}
              className="min-h-[44px] w-20 rounded-md border border-slate-300 px-2.5 py-2 text-sm tabular-nums"
            />
            <button
              type="submit"
              disabled={savingGoal}
              className="min-h-[44px] rounded-md border border-[var(--border-input)] bg-[var(--surface)] px-4 py-2 text-helper font-semibold text-[var(--text-primary)] transition-colors duration-150 ease-[var(--ease-standard)] motion-reduce:transition-none hover:bg-[var(--bg-sidebar)] disabled:cursor-not-allowed disabled:border-[var(--border-subtle)] disabled:bg-[var(--bg-app)] disabled:text-[var(--text-muted)]"
            >
              {savingGoal ? "Saving..." : "Set"}
            </button>
          </form>
        </div>

        {goalStatus && (
          <p role="status" className="mt-2 text-helper font-medium text-emerald-700">
            {goalStatus}
          </p>
        )}
        {goalError && (
          <p role="alert" className="mt-2 text-helper font-medium text-rose-700">
            {goalError}
          </p>
        )}

        {loading || !report ? (
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {[0, 1, 2].map((slot) => (
              <div
                key={slot}
                className="h-[68px] animate-pulse rounded-lg border border-slate-200 bg-slate-50 p-3 motion-reduce:animate-none"
              />
            ))}
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="flex items-center gap-3 rounded-lg border border-slate-200 p-3">
              <Target className="h-4 w-4 text-teal-700" aria-hidden="true" />
              <div>
                <p className="text-helper text-slate-600">Today&apos;s Progress</p>
                <p className="text-lg font-bold text-slate-900 tabular-nums">
                  {report.streak.todayCount} / {report.streak.dailyGoal}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-lg border border-slate-200 p-3">
              <Flame className="h-4 w-4 text-amber-600" aria-hidden="true" />
              <div>
                <p className="text-helper text-slate-600">Current Streak</p>
                <p className="text-lg font-bold text-slate-900 tabular-nums">
                  {report.streak.currentStreak} day
                  {report.streak.currentStreak === 1 ? "" : "s"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-lg border border-slate-200 p-3">
              <Check
                className="h-4 w-4 text-emerald-700"
                aria-hidden="true"
              />
              <div>
                <p className="text-helper text-slate-600">Longest Streak</p>
                <p className="text-lg font-bold text-slate-900 tabular-nums">
                  {report.streak.longestStreak} day
                  {report.streak.longestStreak === 1 ? "" : "s"}
                </p>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Study modes grid */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Link
          href="/practice"
          className="flex min-h-[44px] items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm hover:border-teal-600"
        >
          <Layers className="mt-0.5 h-5 w-5 shrink-0 text-teal-700" aria-hidden="true" />
          <div>
            <h3 className="font-semibold text-slate-900">Practice Mode</h3>
            <p className="mt-0.5 text-helper text-slate-600">
              Sequential, random, range, or topic filters with confidence
              tracking and source page images.
            </p>
          </div>
        </Link>

        <Link
          href="/exam"
          className="flex min-h-[44px] items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm hover:border-teal-600"
        >
          <Timer
            className="mt-0.5 h-5 w-5 shrink-0 text-teal-700"
            aria-hidden="true"
          />
          <div>
            <h3 className="font-semibold text-slate-900">Timed Mock Exam</h3>
            <p className="mt-0.5 text-helper text-slate-600">
              25, 50, or 100 questions with countdown timer, print-friendly
              paper, and full review.
            </p>
          </div>
        </Link>

        <Link
          href="/wrong-bank"
          className="flex min-h-[44px] items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm hover:border-teal-600"
        >
          <Repeat className="mt-0.5 h-5 w-5 shrink-0 text-rose-700" aria-hidden="true" />
          <div>
            <h3 className="font-semibold text-slate-900">
              Wrong-Answer Bank &amp; Mistake Queue
            </h3>
            <p className="mt-0.5 text-helper text-slate-600">
              Spaced repetition (1, 3, 7, 14 days) with tailored fix prompts.
              Graduates after 2 correct reviews in a row.
            </p>
          </div>
        </Link>

        <Link
          href="/practice?saved=1"
          className="flex min-h-[44px] items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm hover:border-teal-600"
        >
          <Star
            className="mt-0.5 h-5 w-5 shrink-0 text-amber-600"
            aria-hidden="true"
          />
          <div>
            <h3 className="font-semibold text-slate-900 tabular-nums">
              Saved Questions ({report ? report.bookmarksCount : "—"})
            </h3>
            <p className="mt-0.5 text-helper text-slate-600">
              Practice only the questions you bookmarked with the star button.
            </p>
          </div>
        </Link>
      </section>
    </div>
  );
}

