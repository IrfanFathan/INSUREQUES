"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  AlertCircle,
  Compass,
  Download,
  Tag,
  Upload,
} from "lucide-react";
import { MISTAKE_TAGS } from "@/lib/labels";
import type { ProgressReport } from "@/lib/progress";
import { formatLocalDate } from "@/lib/streak";

export default function ProgressPage() {
  const [report, setReport] = useState<ProgressReport | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [backupStatus, setBackupStatus] = useState<string | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);

  async function loadReport() {
    setLoadError(null);
    try {
      const res = await fetch(`/api/progress?localDate=${formatLocalDate()}`);
      if (!res.ok) {
        setLoadError("Unable to load progress data. Please try again.");
        return;
      }
      setReport(await res.json());
    } catch {
      setLoadError("Network error while loading progress.");
    }
  }

  useEffect(() => {
    void loadReport();
  }, []);

  async function handleExport() {
    setBackupStatus(null);
    setBackupError(null);
    const res = await fetch("/api/progress/backup");
    if (!res.ok) {
      setBackupError("Failed to export progress.");
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `insureques-progress-${formatLocalDate()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setBackupStatus("Progress backup exported.");
  }

  async function handleImport(e: React.ChangeEvent<HTMLInputElement>) {
    setBackupStatus(null);
    setBackupError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = await fetch("/api/progress/backup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed),
      });
      const data = await res.json();
      if (!res.ok) {
        setBackupError(data.error ?? "Import rejected.");
        return;
      }
      setBackupStatus(
        `Imported ${data.importedAttempts} attempts, ${data.importedWrongBank} wrong-bank items, and ${data.importedBookmarks} bookmarks.`
      );
      await loadReport();
    } catch {
      setBackupError("Invalid JSON file.");
    } finally {
      e.target.value = "";
    }
  }

  const tagLabel = (tag: string | null) =>
    MISTAKE_TAGS.find((t) => t.value === tag)?.label ?? tag ?? "Untagged";

  if (loadError) {
    return (
      <div
        role="alert"
        lang="en"
        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-300 bg-rose-50 p-5 text-sm text-rose-900"
      >
        <span>{loadError}</span>
        <button
          type="button"
          onClick={() => void loadReport()}
          className="min-h-[44px] rounded-lg bg-rose-700 px-4 py-2 text-helper font-semibold text-white hover:bg-rose-800"
        >
          Retry
        </button>
      </div>
    );
  }

  if (!report) {
    return (
      <div lang="en" className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
        Loading progress...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div lang="en" className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Learning Progress
          </h1>
          <p className="text-helper text-slate-600 tabular-nums">
            {report.attemptedDistinct} of {report.totalUsable} questions
            attempted • {report.accuracyPct}% overall accuracy
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-helper font-semibold text-slate-800 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Export JSON</span>
          </button>
          <label className="focus-within-ring inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-lg border border-slate-400 bg-white px-3 py-1.5 text-helper font-semibold text-slate-800 hover:bg-slate-50">
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Import JSON</span>
            <input
              type="file"
              accept="application/json"
              onChange={handleImport}
              className="sr-only"
            />
          </label>
        </div>
      </div>

      {backupStatus && (
        <p lang="en" role="status" className="rounded-lg bg-emerald-50 p-3 text-helper font-medium text-emerald-800 tabular-nums">
          {backupStatus}
        </p>
      )}
      {backupError && (
        <p lang="en" role="alert" className="rounded-lg bg-rose-50 p-3 text-helper font-medium text-rose-800">
          {backupError}
        </p>
      )}

      {/* 1. Sure But Wrong — Highlighted FIRST */}
      <section className="rounded-xl border-2 border-rose-300 bg-white p-4 shadow-sm sm:p-5">
        <div lang="en" className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-5 w-5 text-rose-700" aria-hidden="true" />
            <h2 className="text-base font-bold text-rose-950 tabular-nums">
              Sure but wrong ({report.sureButWrong.length})
            </h2>
          </div>
          {report.mostCommonMistake && (
            <span className="rounded-full bg-rose-100 px-3 py-1 text-helper font-semibold text-rose-900 tabular-nums">
              Most common mistake:{" "}
              {tagLabel(report.mostCommonMistake.tag)} (
              {report.mostCommonMistake.count})
            </span>
          )}
        </div>
        <p lang="en" className="mt-1 text-helper text-slate-600">
          High-confidence mistakes show blind spots. Review these first!
        </p>

        {report.sureButWrong.length === 0 ? (
          <p lang="en" className="mt-3 text-helper text-slate-600">
            No &ldquo;Sure but wrong&rdquo; answers recorded yet.
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {report.sureButWrong.map((item) => (
              <li
                key={item.attemptId}
                className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-rose-100 bg-rose-50/40 p-3"
              >
                <div className="min-w-0 flex-1">
                  <div lang="en" className="flex flex-wrap items-center gap-2 text-helper">
                    <span className="font-bold text-slate-900 tabular-nums">
                      {item.questionId}
                    </span>
                    <span className="text-slate-600 tabular-nums">
                      Page {item.sourcePage}
                    </span>
                    <span className="rounded bg-white px-1.5 py-0.5 font-medium text-rose-800">
                      {tagLabel(item.mistakeTag)}
                    </span>
                  </div>
                  <p
                    lang="ml"
                    className="mt-1 line-clamp-2 text-ml-body text-slate-800"
                  >
                    {item.questionMl}
                  </p>
                </div>
                <Link
                  lang="en"
                  href={`/practice?id=${item.questionId}`}
                  className="shrink-0 rounded-md bg-slate-900 px-3 py-1.5 text-helper font-semibold text-white hover:bg-slate-800"
                >
                  Review
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Study Plan Suggestions */}
      <section lang="en" className="rounded-xl border border-teal-200 bg-teal-50/50 p-4 shadow-sm sm:p-5">
        <div className="flex items-center gap-2">
          <Compass className="h-5 w-5 text-teal-800" aria-hidden="true" />
          <h2 className="text-base font-bold text-slate-900">
            Suggested Next 3 Topics to Study
          </h2>
        </div>
        <ol className="mt-3 space-y-2">
          {report.studyPlan.map((item, idx) => (
            <li
              key={item.topic}
              className="rounded-lg border border-teal-100 bg-white p-3"
            >
              <p className="text-sm font-bold text-teal-900 tabular-nums">
                {idx + 1}. {item.label}
              </p>
              <p className="mt-0.5 text-helper text-slate-700">{item.reason}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Accuracy by Confidence & Mistake Tags */}
      <div lang="en" className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <h2 className="text-sm font-bold text-slate-900">
            Accuracy by Confidence Level
          </h2>
          <div className="mt-3 space-y-2">
            {report.byConfidence.map((c) => (
              <div
                key={c.confidence}
                className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-helper sm:text-sm"
              >
                <span className="font-medium capitalize text-slate-800">
                  {c.confidence}
                </span>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {c.correct}/{c.total} ({c.accuracyPct}%)
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <h2 className="text-sm font-bold text-slate-900">
            Mistake Tag Breakdown
          </h2>
          {report.mistakeCounts.length === 0 ? (
            <p className="mt-3 text-helper text-slate-600">
              No mistake tags recorded yet.
            </p>
          ) : (
            <div className="mt-3 space-y-2">
              {report.mistakeCounts.map((m) => (
                <div
                  key={m.tag}
                  className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-helper sm:text-sm"
                >
                  <span className="font-medium text-slate-800">
                    {tagLabel(m.tag)}
                  </span>
                  <span className="font-semibold text-slate-900 tabular-nums">
                    {m.count}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Accuracy by Range & Topic */}
      <div lang="en" className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <h2 className="text-sm font-bold text-slate-900">
            Accuracy by Question Range
          </h2>
          <div className="mt-3 space-y-2">
            {report.byRange.map((r) => (
              <div
                key={r.label}
                className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-helper sm:text-sm"
              >
                <span className="font-medium text-slate-800 tabular-nums">{r.label}</span>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {r.correct}/{r.attempted} ({r.accuracyPct}%)
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <h2 className="text-sm font-bold text-slate-900">
            Accuracy by Topic
          </h2>
          <div className="mt-3 space-y-2">
            {report.byTopic.map((t) => (
              <div
                key={t.topic}
                className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-helper sm:text-sm"
              >
                <span className="font-medium text-slate-800 tabular-nums">
                  {t.label} ({t.totalQuestions})
                </span>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {t.correct}/{t.attempted} ({t.accuracyPct}%)
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Unsure topic tags for admin review */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div lang="en" className="flex items-center gap-2">
          <Tag className="h-4 w-4 text-slate-700" aria-hidden="true" />
          <h2 className="text-sm font-bold text-slate-900 tabular-nums">
            Unsure Topic Tags ({report.unsureTopicQuestions.length})
          </h2>
        </div>
        <p lang="en" className="mt-1 text-helper text-slate-600">
          Questions marked as uncertain during automatic topic tagging so an
          admin can verify or update them.
        </p>
        {report.unsureTopicQuestions.length === 0 ? (
          <p lang="en" className="mt-2 text-helper text-slate-600">
            All topic tags are confident or reviewed.
          </p>
        ) : (
          <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {report.unsureTopicQuestions.slice(0, 20).map((uq) => (
              <li
                key={uq.id}
                className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-helper"
              >
                <div lang="en" className="flex items-center justify-between font-semibold text-slate-900 tabular-nums">
                  <span>
                    {uq.id} (Page {uq.source_page})
                  </span>
                  <span className="rounded bg-amber-100 px-1.5 py-0.5 text-helper text-amber-900">
                    {uq.topic}
                  </span>
                </div>
                <p lang="ml" className="mt-1 line-clamp-2 text-ml-body text-slate-700">
                  {uq.question_ml}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

