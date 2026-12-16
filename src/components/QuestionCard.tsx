"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Check,
  CircleDot,
  Flag,
  ImageIcon,
  Star,
  Volume2,
  X,
} from "lucide-react";
import {
  CONFIDENCE_OPTIONS,
  MISTAKE_TAGS,
  OPTION_INDEX_LABEL,
  OPTION_KEYS,
  TOPIC_LABELS,
} from "@/lib/labels";
import { formatLocalDate } from "@/lib/streak";
import { enqueueOfflineAction } from "@/lib/offline-queue";
import type {
  ConfidenceLevel,
  GlossaryTerm,
  MistakeTag,
  OptionKey,
  PublicQuestion,
} from "@/lib/types";
import { BilingualText } from "./BilingualText";
import { MalayalamTextWithGlossary } from "./MalayalamTextWithGlossary";
import { Button } from "./ui/Button";

export interface SubmissionFeedback {
  attemptId: number;
  correct: boolean;
  correct_answer: OptionKey;
  explanation_ml: string;
  explanation_status: string | null;
  cropped_image_url: string;
  wrong_bank_status: {
    inBank: boolean;
    removed: boolean;
    consecutiveCorrect: number;
    intervalDays: number;
    nextReviewAt: string | null;
  };
}

interface QuestionCardProps {
  question: PublicQuestion;
  glossary: GlossaryTerm[];
  mode?: "practice" | "wrong_bank" | "saved";
  onNext?: () => void;
  hasNext?: boolean;
  onAnswered?: (feedback: SubmissionFeedback, selected: OptionKey) => void;
  onBookmarkChange?: (questionId: string, bookmarked: boolean) => void;
}

export function QuestionCard({
  question,
  glossary,
  mode = "practice",
  onNext,
  hasNext = false,
  onAnswered,
  onBookmarkChange,
}: QuestionCardProps) {
  const [confidence, setConfidence] = useState<ConfidenceLevel>("sure");
  const [selected, setSelected] = useState<OptionKey | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<SubmissionFeedback | null>(null);
  const [selectedMistake, setSelectedMistake] = useState<MistakeTag | null>(
    null
  );
  const [mistakeSaved, setMistakeSaved] = useState(false);
  const [mistakeError, setMistakeError] = useState<string | null>(null);
  const [showFullPage, setShowFullPage] = useState(false);
  const [bookmarked, setBookmarked] = useState(Boolean(question.bookmarked));
  const [bookmarkStatus, setBookmarkStatus] = useState<string | null>(null);
  const [bookmarkError, setBookmarkError] = useState<string | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportNote, setReportNote] = useState("");
  const [reportSent, setReportSent] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [hasMalayalamVoice, setHasMalayalamVoice] = useState<boolean | null>(
    null
  );
  const [isSpeaking, setIsSpeaking] = useState(false);

  // Reset per-question state when question changes
  useEffect(() => {
    setConfidence("sure");
    setSelected(null);
    setSubmitting(false);
    setFeedback(null);
    setSelectedMistake(null);
    setMistakeSaved(false);
    setMistakeError(null);
    setShowFullPage(false);
    setBookmarked(Boolean(question.bookmarked));
    setBookmarkStatus(null);
    setBookmarkError(null);
    setReportOpen(false);
    setReportNote("");
    setReportSent(false);
    setReportError(null);
    setErrorMsg(null);
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  }, [question.id, question.bookmarked]);

  // Detect Malayalam TTS voice availability without assuming it is installed
  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setHasMalayalamVoice(false);
      return;
    }
    const detectVoices = () => {
      const voices = window.speechSynthesis.getVoices();
      const found = voices.some((v) =>
        v.lang.toLowerCase().startsWith("ml")
      );
      setHasMalayalamVoice(found);
    };
    detectVoices();
    window.speechSynthesis.addEventListener("voiceschanged", detectVoices);
    return () => {
      window.speechSynthesis.removeEventListener("voiceschanged", detectVoices);
    };
  }, []);

  async function handleSubmit() {
    if (!selected || submitting || feedback) return;
    setSubmitting(true);
    setErrorMsg(null);

    const payload = {
      questionId: question.id,
      selectedOption: selected,
      confidence,
      mode,
      localDate: formatLocalDate(),
    };

    try {
      const res = await fetch("/api/answer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error ?? "Failed to submit answer");
        setSubmitting(false);
        return;
      }
      setFeedback(data);
      onAnswered?.(data, selected);
    } catch {
      enqueueOfflineAction("/api/answer", payload);
      setErrorMsg(
        "You appear to be offline. Answer queued and will sync when online (answer checking requires connectivity)."
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleMistakeTag(tag: MistakeTag) {
    if (!feedback) return;
    setSelectedMistake(tag);
    setMistakeSaved(false);
    setMistakeError(null);
    const payload = {
      attemptId: feedback.attemptId,
      questionId: question.id,
      mistakeTag: tag,
      confusedWithOption:
        tag === "confused_options" ? feedback.correct_answer : null,
    };
    try {
      const res = await fetch("/api/attempt/mistake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setMistakeError(data.error ?? "Could not save mistake tag. Please retry.");
        return;
      }
      setMistakeSaved(true);
    } catch {
      enqueueOfflineAction("/api/attempt/mistake", payload);
      setMistakeSaved(true);
    }
  }

  async function handleToggleBookmark() {
    setBookmarkStatus(null);
    setBookmarkError(null);
    try {
      const res = await fetch("/api/bookmarks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questionId: question.id }),
      });
      if (!res.ok) {
        setBookmarkError("Could not update bookmark. Please try again.");
        return;
      }
      const data = await res.json();
      const nextSaved = Boolean(data.bookmarked);
      setBookmarked(nextSaved);
      setBookmarkStatus(nextSaved ? "Saved to bookmarks." : "Removed from bookmarks.");
      onBookmarkChange?.(question.id, nextSaved);
    } catch {
      setBookmarkError("Network error while updating bookmark.");
    }
  }

  async function handleSendReport(e: React.FormEvent) {
    e.preventDefault();
    setReportError(null);
    setReportSent(false);
    if (!reportNote.trim()) {
      setReportError("Please describe what looks wrong before sending.");
      return;
    }
    const payload = { questionId: question.id, note: reportNote.trim() };
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setReportError(data.error ?? "Failed to submit report. Please try again.");
        return;
      }
      setReportSent(true);
      setReportNote("");
    } catch {
      enqueueOfflineAction("/api/reports", payload);
      setReportSent(true);
      setReportNote("");
    }
  }

  function handleSpeak() {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const textToRead = [
      question.question_ml,
      `1: ${question.options.a}`,
      `2: ${question.options.b}`,
      `3: ${question.options.c}`,
      `4: ${question.options.d}`,
    ].join(". ");
    const utterance = new SpeechSynthesisUtterance(textToRead);
    utterance.lang = "ml-IN";
    const voices = window.speechSynthesis.getVoices();
    const mlVoice = voices.find((v) =>
      v.lang.toLowerCase().startsWith("ml")
    );
    if (mlVoice) {
      utterance.voice = mlVoice;
    }
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  }

  // Keyboard shortcuts: 1-4 to select, Enter to submit, N for next
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT")
      ) {
        return;
      }

      if (!feedback && ["1", "2", "3", "4"].includes(e.key)) {
        const keyMap: Record<string, OptionKey> = {
          "1": "a",
          "2": "b",
          "3": "c",
          "4": "d",
        };
        setSelected(keyMap[e.key]);
      } else if (e.key === "Enter" && !feedback && selected) {
        // Avoid double triggering when a button already handles Enter
        if (target?.tagName !== "BUTTON") {
          e.preventDefault();
          void handleSubmit();
        }
      } else if ((e.key === "n" || e.key === "N") && feedback && hasNext) {
        e.preventDefault();
        onNext?.();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  return (
    <section
      aria-label={`Question ${question.id}`}
      className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6"
    >
      {/* Top metadata & actions */}
      <div
        lang="en"
        className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md bg-slate-900 px-2 py-0.5 text-helper font-semibold text-white tabular-nums">
            {question.id}
          </span>
          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-helper text-slate-700 tabular-nums">
            Page {question.source_page}
          </span>
          <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-2 py-0.5 text-helper font-medium text-[var(--text-primary)]">
            {TOPIC_LABELS[question.topic]}
            {question.topic_unsure ? " (unsure)" : ""}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {hasMalayalamVoice && (
            <button
              type="button"
              onClick={handleSpeak}
              aria-pressed={isSpeaking}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-slate-200 px-3 py-2 text-helper font-medium text-slate-700 hover:bg-slate-100"
            >
              <Volume2 className="h-5 w-5" aria-hidden="true" />
              <span>{isSpeaking ? "Stop" : "Read aloud"}</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleToggleBookmark}
            aria-pressed={bookmarked}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-md border px-3 py-2 text-helper font-medium ${
              bookmarked
                ? "border-amber-400 bg-amber-50 text-amber-900"
                : "border-slate-200 text-slate-700 hover:bg-slate-100"
            }`}
          >
            <Star
              className={`h-5 w-5 ${bookmarked ? "fill-amber-500 text-amber-600" : ""}`}
              aria-hidden="true"
            />
            <span>{bookmarked ? "Saved" : "Save"}</span>
          </button>
          <button
            type="button"
            onClick={() => setReportOpen((v) => !v)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-slate-200 px-3 py-2 text-helper font-medium text-slate-700 hover:bg-slate-100"
          >
            <Flag className="h-5 w-5" aria-hidden="true" />
            <span>Report error</span>
          </button>
        </div>
      </div>

      {bookmarkStatus && (
        <p lang="en" role="status" className="mt-2 text-helper font-medium text-emerald-700">
          {bookmarkStatus}
        </p>
      )}
      {bookmarkError && (
        <p lang="en" role="alert" className="mt-2 text-helper font-medium text-rose-700">
          {bookmarkError}
        </p>
      )}

      {/* Source review warning */}
      {question.needs_review && (
        <div
          role="note"
          lang="en"
          className="mt-3 flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-helper font-medium text-amber-900 sm:text-sm"
        >
          <AlertTriangle
            className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
            aria-hidden="true"
          />
          <div>
            <span>Source text may have errors - report</span>
            {question.review_reason && (
              <span className="ml-1 font-normal text-amber-800">
                (<BilingualText text={question.review_reason} />)
              </span>
            )}
          </div>
        </div>
      )}

      {/* Report error form */}
      {reportOpen && (
        <form
          lang="en"
          onSubmit={handleSendReport}
          className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3"
        >
          <label
            htmlFor={`report-${question.id}`}
            className="block text-helper font-semibold text-slate-800"
          >
            Report an error in {question.id} (goes to Admin review queue)
          </label>
          <textarea
            id={`report-${question.id}`}
            rows={2}
            value={reportNote}
            onChange={(e) => setReportNote(e.target.value)}
            placeholder="Describe what looks wrong compared to the page image..."
            className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900"
          />
          <div className="mt-2 flex items-center justify-between gap-2">
            {reportError ? (
              <span role="alert" className="text-helper font-medium text-rose-700">
                {reportError}
              </span>
            ) : reportSent ? (
              <span role="status" className="text-helper font-medium text-emerald-700">
                Report submitted. Thank you!
              </span>
            ) : (
              <span className="text-helper text-slate-500 tabular-nums">
                Admin will compare stored text with Page {question.source_page}.
              </span>
            )}
            <button
              type="submit"
              className="min-h-[44px] rounded-md bg-slate-800 px-4 py-2 text-helper font-semibold text-white hover:bg-slate-700"
            >
              Send Report
            </button>
          </div>
        </form>
      )}

      {/* Question text with linked glossary terms */}
      <div className="mt-4">
        <MalayalamTextWithGlossary
          text={question.question_ml}
          glossary={glossary}
        />
      </div>

      {/* Malayalam TTS voice hint when unavailable (placed below question so question is read first) */}
      {hasMalayalamVoice === false && (
        <p lang="en" className="mt-2 text-helper text-[var(--text-muted)]">
          Read-aloud unavailable: no Malayalam (<code>ml-IN</code>) speech voice
          is installed on this device. Install a Malayalam voice in your OS or
          Android Text-to-Speech settings to enable audio playback.
        </p>
      )}

      {/* Confidence selector (before submit) */}
      <fieldset lang="en" className="mt-4" disabled={Boolean(feedback)}>
        <legend className="text-helper font-semibold uppercase tracking-wide text-slate-600">
          Confidence before answering
        </legend>
        <div className="mt-1.5 grid grid-cols-3 gap-2">
          {CONFIDENCE_OPTIONS.map((opt) => {
            const active = confidence === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={active}
                onClick={() => setConfidence(opt.value)}
                className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-helper font-semibold transition-colors duration-150 ease-[var(--ease-standard)] motion-reduce:transition-none disabled:cursor-not-allowed sm:text-sm ${
                  active
                    ? "border-[var(--action)] bg-[var(--action)] text-[var(--action-text)] hover:bg-[var(--action-hover)]"
                    : "border-[var(--border-input)] bg-[var(--surface)] text-[var(--text-primary)] hover:bg-[var(--bg-sidebar)]"
                }`}
              >
                {active && (
                  <Check className="h-5 w-5 shrink-0" aria-hidden="true" />
                )}
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      </fieldset>

      {/* Options list */}
      <div className="mt-4 space-y-2.5" role="group" aria-label="Answer options">
        {OPTION_KEYS.map((key) => {
          const isSelected = selected === key;
          const isCorrectOption = feedback?.correct_answer === key;
          const isWrongSelected =
            Boolean(feedback) && isSelected && !isCorrectOption;

          let containerStyle =
            "border border-[var(--border-input)] bg-[var(--surface)] text-[var(--text-primary)] hover:bg-[var(--bg-sidebar)]";
          let statusLabel = "";
          let StatusIcon: typeof Check | null = null;

          if (!feedback && isSelected) {
            containerStyle =
              "border-2 border-[var(--action)] bg-[var(--bg-sidebar)] font-medium text-[var(--text-primary)]";
            statusLabel = "Selected";
            StatusIcon = CircleDot;
          } else if (feedback && isCorrectOption) {
            containerStyle =
              "border-2 border-[var(--success)] bg-[var(--success-soft)] text-[var(--text-primary)]";
            statusLabel = "Correct";
            StatusIcon = Check;
          } else if (isWrongSelected) {
            containerStyle =
              "border-2 border-[var(--error)] bg-[var(--error-soft)] text-[var(--text-primary)]";
            statusLabel = "Incorrect";
            StatusIcon = X;
          }

          return (
            <button
              key={key}
              type="button"
              disabled={Boolean(feedback)}
              aria-pressed={isSelected}
              onClick={() => setSelected(key)}
              className={`flex min-h-[48px] w-full items-start justify-between gap-2 rounded-lg p-3 text-left transition-colors duration-150 ease-[var(--ease-standard)] motion-reduce:transition-none ${containerStyle}`}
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
                  {question.options[key]}
                </span>
              </div>

              {StatusIcon && statusLabel && (
                <span
                  lang="en"
                  className="mt-0.5 flex shrink-0 items-center gap-1 text-helper font-semibold"
                >
                  <StatusIcon className="h-5 w-5" aria-hidden="true" />
                  <span>{statusLabel}</span>
                </span>
              )}
            </button>
          );
        })}
      </div>

      {errorMsg && (
        <p lang="en" role="alert" className="mt-3 text-sm font-medium text-rose-700">
          {errorMsg}
        </p>
      )}

      {/* Submit / Next controls (sticky bottom bar on mobile, inline on sm+) */}
      <div
        lang="en"
        className="fixed inset-x-0 bottom-0 z-20 flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] bg-[var(--surface)]/95 px-4 py-2.5 shadow-md backdrop-blur sm:static sm:z-auto sm:mt-4 sm:border-t-0 sm:bg-transparent sm:p-0 sm:shadow-none sm:backdrop-blur-none"
      >
        <p className="hidden text-helper text-slate-600 sm:block">
          Keys: <code>1-4</code> select, <code>Enter</code> submit,{" "}
          <code>N</code> next
        </p>
        <div className="flex w-full items-center justify-end gap-2 sm:w-auto">
          <Button
            variant="primary"
            disabled={!selected || submitting || Boolean(feedback)}
            onClick={handleSubmit}
            className="flex-1 sm:flex-none"
          >
            {submitting ? "Checking..." : "Submit Answer"}
          </Button>
          {hasNext && onNext && (
            <Button
              variant="primary"
              onClick={onNext}
              className="flex-1 sm:flex-none"
            >
              Next Question (N)
            </Button>
          )}
        </div>
      </div>

      {/* Feedback & Learning Section */}
      {feedback && (
        <div className="mt-5 space-y-4 border-t border-slate-200 pt-4">
          <div
            role="status"
            lang="en"
            className={`flex items-start gap-2 rounded-lg border p-3 ${
              feedback.correct
                ? "border-emerald-300 bg-emerald-50 text-emerald-950"
                : "border-rose-300 bg-rose-50 text-rose-950"
            }`}
          >
            {feedback.correct ? (
              <Check className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <X className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <div className="text-sm">
              <p className="font-bold">
                {feedback.correct
                  ? "Correct!"
                  : `Incorrect — Correct option is ${OPTION_INDEX_LABEL[feedback.correct_answer]} (${feedback.correct_answer.toUpperCase()})`}
              </p>
              {feedback.wrong_bank_status.removed && (
                <p className="mt-0.5 text-helper">
                  2 correct reviews in a row — removed from Wrong-Answer Bank!
                </p>
              )}
              {feedback.wrong_bank_status.inBank && (
                <p className="mt-0.5 text-helper tabular-nums">
                  In Wrong-Answer Bank (next review in{" "}
                  {feedback.wrong_bank_status.intervalDays} day
                  {feedback.wrong_bank_status.intervalDays === 1 ? "" : "s"}).
                </p>
              )}
            </div>
          </div>

          {feedback.explanation_ml && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div lang="en" className="flex items-center justify-between gap-2">
                <span className="text-helper font-semibold uppercase tracking-wide text-slate-600">
                  Explanation
                </span>
                {feedback.explanation_status && (
                  <span className="rounded bg-slate-200 px-1.5 py-0.5 text-helper font-medium text-slate-700">
                    {feedback.explanation_status}
                  </span>
                )}
              </div>
              <p lang="ml" className="mt-1.5 whitespace-pre-line text-ml-body text-slate-800">
                {feedback.explanation_ml}
              </p>
            </div>
          )}

          {/* Mistake tagger after wrong answer */}
          {!feedback.correct && (
            <div lang="en" className="rounded-lg border border-rose-200 bg-rose-50/40 p-3">
              <p className="text-helper font-semibold text-slate-800">
                Why did you miss this? (Tag your mistake)
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {MISTAKE_TAGS.map((tag) => {
                  const active = selectedMistake === tag.value;
                  return (
                    <button
                      key={tag.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => handleMistakeTag(tag.value)}
                      className={`min-h-[44px] rounded-md border px-3 py-2 text-helper font-medium transition-colors duration-150 ease-[var(--ease-standard)] motion-reduce:transition-none ${
                        active
                          ? "border-rose-700 bg-rose-700 text-white"
                          : "border-slate-300 bg-white text-slate-800 hover:bg-slate-100"
                      }`}
                    >
                      {tag.label}
                    </button>
                  );
                })}
              </div>
              {mistakeSaved && (
                <p role="status" className="mt-1.5 text-helper font-medium text-emerald-700">
                  Mistake tag saved.
                </p>
              )}
              {mistakeError && (
                <p role="alert" className="mt-1.5 text-helper font-medium text-rose-700">
                  {mistakeError}
                </p>
              )}
            </div>
          )}

          {/* Source page image */}
          <div lang="en" className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-helper font-semibold text-slate-700 tabular-nums">
                <ImageIcon className="h-4 w-4" aria-hidden="true" />
                <span>Original Source Image (Page {question.source_page})</span>
              </div>
              <button
                type="button"
                onClick={() => setShowFullPage((v) => !v)}
                className="inline-flex min-h-[44px] items-center px-2 text-helper font-semibold text-[var(--text-primary)] underline hover:text-[var(--action-hover)]"
              >
                {showFullPage ? "Show question row crop" : "Show full page"}
              </button>
            </div>
            <div className="mt-2 overflow-x-auto rounded border border-slate-200 bg-white">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`${feedback.cropped_image_url}${showFullPage ? "&full=1" : ""}`}
                alt={`Source PDF page ${question.source_page} for question ${question.id}`}
                className="h-auto w-full max-w-full"
                loading="lazy"
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

