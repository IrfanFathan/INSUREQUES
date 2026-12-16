"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  Bookmark,
  CheckCircle2,
  ClipboardCheck,
  Flame,
  Layers,
  Repeat,
  Target,
} from "lucide-react";
import type { ProgressReport } from "@/lib/progress";
import { formatLocalDate } from "@/lib/streak";

export default function HomePage() {
  const [report, setReport] = useState<ProgressReport | null>(null);
  const [goalInput, setGoalInput] = useState("10");
  const [savingGoal, setSavingGoal] = useState(false);

  async function loadProgress() {
    const localDate = formatLocalDate();
    const res = await fetch(`/api/progress?localDate=${localDate}`);
    if (res.ok) {
      const data: ProgressReport = await res.json();
      setReport(data);
      setGoalInput(String(data.streak.dailyGoal));
    }
  }

  useEffect(() => {
    void loadProgress();
  }, []);

  async function handleSaveGoal(e: React.FormEvent) {
    e.preventDefault();
    setSavingGoal(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dailyGoal: Number(goalInput) }),
      });
      if (res.ok) {
        await loadProgress();
      }
    } finally {
      setSavingGoal(false);
    }
  }

  return (
    <div lang="en" className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
              Malayalam Insurance Exam Prep
            </h1>
            <p className="max-w-xl text-sm text-slate-600">
              Practice{" "}
              <span className="font-semibold text-slate-900 tabular-nums">
                {report?.totalUsable ?? 278}
              </span>{" "}
              verified Malayalam MCQs, review mistakes with spaced repetition,
              and sit timed mock exams.
            </p>
          </div>
          <Link
            href={`/practice?id=${report?.continueQuestionId ?? "Q001"}`}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-teal-800 tabular-nums"
          >
            <span>Continue ({report?.continueQuestionId ?? "Q001"})</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        {/* Core metrics */}
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <p className="text-helper font-medium text-slate-600">Usable Pool</p>
            <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
              {report?.totalUsable ?? 278}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <p className="text-helper font-medium text-slate-600">Attempted</p>
            <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
              {report?.attemptedDistinct ?? 0}
              <span className="ml-1 text-helper font-normal text-slate-500 tabular-nums">
                / {report?.totalUsable ?? 278}
              </span>
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <p className="text-helper font-medium text-slate-600">Correct %</p>
            <p className="mt-1 text-2xl font-bold text-emerald-700 tabular-nums">
              {report?.accuracyPct ?? 0}%
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <p className="text-helper font-medium text-slate-600">
              Wrong-Answer Bank
            </p>
            <p className="mt-1 text-2xl font-bold text-rose-700 tabular-nums">
              {report?.wrongBankCount ?? 0}
              {report && report.dueWrongBankCount > 0 && (
                <span className="ml-1.5 text-helper font-medium text-rose-600 tabular-nums">
                  ({report.dueWrongBankCount} due)
                </span>
              )}
            </p>
          </div>
        </div>
      </section>

      {/* Daily Goal & Streak */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Flame className="h-5 w-5 text-amber-600" aria-hidden="true" />
            <h2 className="text-base font-bold text-slate-900">
              Daily Goal &amp; Streak
            </h2>
          </div>

          <form onSubmit={handleSaveGoal} className="flex items-center gap-2">
            <label className="text-helper font-medium text-slate-700">
              Daily target
              <input
                type="number"
                min={1}
                max={278}
                value={goalInput}
                onChange={(e) => setGoalInput(e.target.value)}
                className="ml-1.5 w-16 rounded-md border border-slate-300 px-2 py-1 text-sm tabular-nums"
              />
            </label>
            <button
              type="submit"
              disabled={savingGoal}
              className="min-h-[34px] rounded-md border border-slate-300 bg-slate-50 px-3 py-1 text-helper font-semibold text-slate-800 hover:bg-slate-100"
            >
              {savingGoal ? "Saving..." : "Set"}
            </button>
          </form>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="flex items-center gap-3 rounded-lg border border-slate-200 p-3">
            <Target className="h-5 w-5 text-teal-700" aria-hidden="true" />
            <div>
              <p className="text-helper text-slate-600">Today&apos;s Progress</p>
              <p className="text-lg font-bold text-slate-900 tabular-nums">
                {report?.streak.todayCount ?? 0} /{" "}
                {report?.streak.dailyGoal ?? 10}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-lg border border-slate-200 p-3">
            <Flame className="h-5 w-5 text-amber-600" aria-hidden="true" />
            <div>
              <p className="text-helper text-slate-600">Current Streak</p>
              <p className="text-lg font-bold text-slate-900 tabular-nums">
                {report?.streak.currentStreak ?? 0} day
                {(report?.streak.currentStreak ?? 0) === 1 ? "" : "s"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-lg border border-slate-200 p-3">
            <CheckCircle2
              className="h-5 w-5 text-emerald-700"
              aria-hidden="true"
            />
            <div>
              <p className="text-helper text-slate-600">Longest Streak</p>
              <p className="text-lg font-bold text-slate-900 tabular-nums">
                {report?.streak.longestStreak ?? 0} day
                {(report?.streak.longestStreak ?? 0) === 1 ? "" : "s"}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Study modes grid */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Link
          href="/practice"
          className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm hover:border-teal-600"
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
          className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm hover:border-teal-600"
        >
          <ClipboardCheck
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
          className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm hover:border-teal-600"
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
          className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm hover:border-teal-600"
        >
          <Bookmark
            className="mt-0.5 h-5 w-5 shrink-0 text-amber-600"
            aria-hidden="true"
          />
          <div>
            <h3 className="font-semibold text-slate-900 tabular-nums">
              Saved Questions ({report?.bookmarksCount ?? 0})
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

