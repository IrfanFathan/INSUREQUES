"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Lock, Shield } from "lucide-react";
import { ALL_TOPICS, TOPIC_LABELS } from "@/lib/labels";
import type {
  ExplanationStatus,
  GlossaryTerm,
  MergedQuestion,
  TopicId,
} from "@/lib/types";

interface AdminReport {
  id: number;
  question_id: string;
  note: string;
  status: string;
  created_at: string;
  question: {
    id: string;
    source_page: number;
    question_ml: string;
    options: Record<"a" | "b" | "c" | "d", string>;
    needs_review: boolean;
    review_reason: string;
    image_url: string;
  } | null;
}

export default function AdminPage() {
  const [password, setPassword] = useState("");
  const [authed, setAuthed] = useState(false);
  const [loggingIn, setLoggingIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [tab, setTab] = useState<"reports" | "questions" | "glossary">(
    "reports"
  );

  const [reports, setReports] = useState<AdminReport[]>([]);
  const [reportError, setReportError] = useState<string | null>(null);
  const [questions, setQuestions] = useState<MergedQuestion[]>([]);
  const [selectedQid, setSelectedQid] = useState("Q001");
  const [editQText, setEditQText] = useState("");
  const [editOpts, setEditOpts] = useState({ a: "", b: "", c: "", d: "" });
  const [editExpl, setEditExpl] = useState("");
  const [editExplStatus, setEditExplStatus] =
    useState<ExplanationStatus>("human-written");
  const [editNeedsReview, setEditNeedsReview] = useState(false);
  const [editTopic, setEditTopic] = useState<TopicId>("other");
  const [editTopicUnsure, setEditTopicUnsure] = useState(false);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [glossaryJson, setGlossaryJson] = useState("");
  const [glossaryMsg, setGlossaryMsg] = useState<string | null>(null);
  const [glossaryError, setGlossaryError] = useState<string | null>(null);

  const loadAdminData = useCallback(async (pwd: string) => {
    try {
      const headers = { "x-admin-password": pwd };
      const [repRes, qRes, gRes] = await Promise.all([
        fetch("/api/reports", { headers }),
        fetch("/api/admin/questions", { headers }),
        fetch("/api/glossary"),
      ]);

      if (repRes.status === 401 || qRes.status === 401) {
        setAuthed(false);
        setAuthError("Invalid admin password (or ADMIN_PASSWORD not set).");
        return;
      }
      if (!repRes.ok || !qRes.ok || !gRes.ok) {
        setAuthError("Failed to load admin data. Please try again.");
        return;
      }
      const repData = await repRes.json();
      const qData = await qRes.json();
      const gData = await gRes.json();
      setReports(repData.reports ?? []);
      setQuestions(qData.questions ?? []);
      setGlossaryJson(JSON.stringify(gData.terms ?? [], null, 2));
      setAuthed(true);
      setAuthError(null);
    } catch {
      setAuthError("Network error while connecting to admin API.");
    }
  }, []);

  useEffect(() => {
    const q = questions.find((item) => item.id === selectedQid);
    if (q) {
      setEditQText(q.question_ml);
      setEditOpts({ ...q.options });
      setEditExpl(q.explanation_ml);
      setEditExplStatus(q.explanation_status ?? "human-written");
      setEditNeedsReview(q.needs_review);
      setEditTopic(q.topic);
      setEditTopicUnsure(q.topic_unsure);
    }
  }, [selectedQid, questions]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoggingIn(true);
    try {
      await loadAdminData(password);
    } finally {
      setLoggingIn(false);
    }
  }

  async function handleSaveQuestion(e: React.FormEvent) {
    e.preventDefault();
    setSaveMsg(null);
    setSaveError(null);
    try {
      const res = await fetch("/api/admin/questions", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-admin-password": password,
        },
        body: JSON.stringify({
          questionId: selectedQid,
          question_ml: editQText,
          options: editOpts,
          explanation_ml: editExpl,
          explanation_status: editExplStatus,
          needs_review: editNeedsReview,
          topic: editTopic,
          topic_unsure: editTopicUnsure,
        }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setSaveError(data.error ?? `Failed to save override for ${selectedQid}.`);
        return;
      }
      setSaveMsg(`Saved override for ${selectedQid} in SQLite.`);
      await loadAdminData(password);
    } catch {
      setSaveError("Network error while saving question override.");
    }
  }

  async function handleResolveReport(id: number, status: "resolved" | "open") {
    setReportError(null);
    try {
      const res = await fetch(`/api/admin/reports/${id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-admin-password": password,
        },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) {
        setReportError("Failed to update report status.");
        return;
      }
      await loadAdminData(password);
    } catch {
      setReportError("Network error while updating report status.");
    }
  }

  async function handleSaveGlossary(e: React.FormEvent) {
    e.preventDefault();
    setGlossaryMsg(null);
    setGlossaryError(null);
    try {
      const terms = JSON.parse(glossaryJson) as GlossaryTerm[];
      const res = await fetch("/api/glossary", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "x-admin-password": password,
        },
        body: JSON.stringify({ terms }),
      });
      if (res.ok) {
        setGlossaryMsg("Glossary saved to data/glossary.json.");
      } else {
        setGlossaryError("Failed to save glossary.");
      }
    } catch {
      setGlossaryError("Invalid JSON syntax.");
    }
  }

  if (!authed) {
    return (
      <div
        lang="en"
        className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-4 shadow-[var(--shadow-card)] sm:p-6"
        style={{
          backgroundImage: "url('/brand/login-pattern.webp')",
          backgroundRepeat: "repeat",
          backgroundSize: "320px 320px",
        }}
      >
        <section className="anim-card-enter mx-auto max-w-md rounded-xl border border-slate-200 bg-white/95 p-6 shadow-sm backdrop-blur-sm">
          <div className="mb-4 overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/login-hero.webp"
              srcSet="/brand/login-hero-400.webp 400w, /brand/login-hero.webp 1344w"
              sizes="(max-width: 640px) 400px, 420px"
              alt=""
              aria-hidden="true"
              className="anim-hero-float h-auto w-full object-cover"
            />
          </div>
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-slate-800" aria-hidden="true" />
            <h1 className="text-lg font-bold text-slate-900">Admin Sign In</h1>
          </div>
          <p className="mt-1 text-helper text-slate-600">
            Enter the password configured in the <code>ADMIN_PASSWORD</code>{" "}
            environment variable.
          </p>
          <form onSubmit={handleLogin} className="mt-4 space-y-3">
            <div>
              <label
                htmlFor="admin-password-input"
                className="block text-helper font-semibold text-slate-700"
              >
                Admin password
              </label>
              <input
                id="admin-password-input"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Admin password"
                className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            {authError && (
              <p role="alert" className="text-helper font-medium text-rose-700">
                {authError}
              </p>
            )}
            <button
              type="submit"
              disabled={loggingIn}
              className="min-h-[44px] w-full rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition-colors duration-150 ease-[var(--ease-standard)] motion-reduce:transition-none hover:bg-slate-800 disabled:cursor-not-allowed disabled:border disabled:border-[var(--border-subtle)] disabled:bg-[var(--bg-app)] disabled:text-[var(--text-muted)]"
            >
              {loggingIn ? "Signing in..." : "Unlock Admin"}
            </button>
          </form>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div lang="en" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center gap-2">
          <Shield className="h-4 w-4 text-[var(--text-primary)]" aria-hidden="true" />
          <h1 className="text-xl font-bold text-slate-900">Admin Panel</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: "reports", label: `Error Queue (${reports.filter((r) => r.status === "open").length})` },
              { id: "questions", label: "Edit Overrides" },
              { id: "glossary", label: "Edit Glossary" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`min-h-[44px] rounded-lg border px-3 py-2 text-helper font-semibold transition-colors duration-150 ease-[var(--ease-standard)] motion-reduce:transition-none tabular-nums ${
                tab === t.id
                  ? "border-[var(--action)] bg-[var(--action)] text-[var(--action-text)] hover:bg-[var(--action-hover)]"
                  : "border-[var(--border-input)] bg-[var(--surface)] text-[var(--text-primary)] hover:bg-[var(--bg-sidebar)]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {tab === "reports" && (
        <div className="space-y-4">
          {reportError && (
            <p role="alert" lang="en" className="rounded-lg border border-rose-300 bg-rose-50 p-3 text-helper font-medium text-rose-800">
              {reportError}
            </p>
          )}
          {reports.length === 0 ? (
            <div lang="en" className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-600">
              No error reports submitted yet.
            </div>
          ) : (
            reports.map((rep) => (
              <article
                key={rep.id}
                className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div lang="en" className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                  <div className="flex items-center gap-2 text-helper font-semibold">
                    <span className="rounded bg-slate-900 px-2 py-0.5 text-white tabular-nums">
                      {rep.question_id}
                    </span>
                    <span
                      className={`rounded px-2 py-0.5 ${
                        rep.status === "open"
                          ? "bg-amber-100 text-amber-900"
                          : "bg-emerald-100 text-emerald-900"
                      }`}
                    >
                      {rep.status}
                    </span>
                    <span className="text-slate-500 tabular-nums">
                      {new Date(rep.created_at).toLocaleString()}
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedQid(rep.question_id);
                        setTab("questions");
                      }}
                      className="min-h-[44px] rounded border border-slate-300 px-3 py-2 text-helper font-semibold hover:bg-slate-50"
                    >
                      Edit Override
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleResolveReport(
                          rep.id,
                          rep.status === "open" ? "resolved" : "open"
                        )
                      }
                      className="inline-flex min-h-[44px] items-center gap-1 rounded bg-[var(--action)] px-3 py-2 text-helper font-semibold text-[var(--action-text)] hover:bg-[var(--action-hover)]"
                    >
                      <Check className="h-5 w-5" aria-hidden="true" />
                      <span>
                        {rep.status === "open" ? "Mark Resolved" : "Reopen"}
                      </span>
                    </button>
                  </div>
                </div>

                <p lang="en" className="mt-2 rounded bg-rose-50 p-2 text-helper font-medium text-rose-900">
                  Learner note: {rep.note}
                </p>

                {/* Side by side: stored text vs page image */}
                {rep.question && (
                  <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                      <p lang="en" className="text-helper font-semibold text-slate-600">
                        Stored Question &amp; Options
                      </p>
                      <p lang="ml" className="mt-1.5 text-ml-body text-slate-900">
                        {rep.question.question_ml}
                      </p>
                      <ul className="mt-2 space-y-1 text-ml-body text-slate-800">
                        {(["a", "b", "c", "d"] as const).map((k) => (
                          <li key={k}>
                            <strong lang="en" className="font-sans text-body">
                              {k.toUpperCase()}:
                            </strong>{" "}
                            <span lang="ml" className="text-ml-body">
                              {rep.question?.options[k]}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div lang="en" className="rounded-lg border border-slate-200 bg-white p-2">
                      <p className="mb-1 text-helper font-semibold text-slate-600 tabular-nums">
                        Page {rep.question.source_page} Image
                      </p>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={rep.question.image_url}
                        alt={`Source page for ${rep.question_id}`}
                        className="h-auto w-full rounded"
                      />
                    </div>
                  </div>
                )}
              </article>
            ))
          )}
        </div>
      )}

      {tab === "questions" && (
        <form
          onSubmit={handleSaveQuestion}
          className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6"
        >
          <div lang="en" className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <label className="block w-full text-helper font-semibold text-slate-700 sm:w-auto">
              Select Question
              <select
                value={selectedQid}
                onChange={(e) => setSelectedQid(e.target.value)}
                className="mt-1 block min-h-[44px] w-full max-w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-sm tabular-nums sm:ml-2 sm:mt-0 sm:inline-block sm:w-auto"
              >
                {questions.map((q) => (
                  <option key={q.id} value={q.id}>
                    {q.id} (Page {q.source_page})
                    {q.needs_review ? " [flagged]" : ""}
                    {q.topic_unsure ? " [unsure topic]" : ""}
                  </option>
                ))}
              </select>
            </label>

            <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2.5 py-2 text-helper font-semibold text-slate-800">
              <input
                type="checkbox"
                checked={!editNeedsReview}
                onChange={(e) => setEditNeedsReview(!e.target.checked)}
                className="h-5 w-5 shrink-0"
              />
              <span>Mark as Reviewed (clear source warning)</span>
            </label>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-3">
              <label lang="en" className="block text-helper font-semibold text-slate-700">
                Question Text (Malayalam)
                <textarea
                  rows={4}
                  lang="ml"
                  value={editQText}
                  onChange={(e) => setEditQText(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 p-2 text-ml-body"
                />
              </label>

              {(["a", "b", "c", "d"] as const).map((k) => (
                <label
                  key={k}
                  lang="en"
                  className="block text-helper font-semibold text-slate-700"
                >
                  Option {k.toUpperCase()}
                  <input
                    type="text"
                    lang="ml"
                    value={editOpts[k]}
                    onChange={(e) =>
                      setEditOpts((prev) => ({ ...prev, [k]: e.target.value }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-ml-body"
                  />
                </label>
              ))}
            </div>

            <div className="space-y-3">
              <div lang="en">
                <p className="mb-1 text-helper font-semibold text-slate-700">
                  Source Image Reference
                </p>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/api/page-image?questionId=${encodeURIComponent(selectedQid)}`}
                  alt={`Source image for ${selectedQid}`}
                  className="h-auto w-full rounded border border-slate-200"
                />
              </div>

              <label lang="en" className="block text-helper font-semibold text-slate-700">
                Explanation (Malayalam)
                <textarea
                  rows={3}
                  lang="ml"
                  value={editExpl}
                  onChange={(e) => setEditExpl(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 p-2 text-ml-body"
                />
              </label>

              <div lang="en" className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <label className="block text-helper font-semibold text-slate-700">
                  Explanation Status
                  <select
                    value={editExplStatus}
                    onChange={(e) =>
                      setEditExplStatus(e.target.value as ExplanationStatus)
                    }
                    className="mt-1 min-h-[44px] w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-helper"
                  >
                    <option value="human-written">human-written</option>
                    <option value="AI-drafted, unreviewed">
                      AI-drafted, unreviewed
                    </option>
                  </select>
                </label>

                <label className="block text-helper font-semibold text-slate-700">
                  Topic Tag
                  <select
                    value={editTopic}
                    onChange={(e) => {
                      setEditTopic(e.target.value as TopicId);
                      setEditTopicUnsure(false);
                    }}
                    className="mt-1 min-h-[44px] w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-helper"
                  >
                    {ALL_TOPICS.map((t) => (
                      <option key={t} value={t}>
                        {TOPIC_LABELS[t]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>
          </div>

          {saveMsg && (
            <p role="status" lang="en" className="text-helper font-semibold text-emerald-700">{saveMsg}</p>
          )}
          {saveError && (
            <p role="alert" lang="en" className="text-helper font-semibold text-rose-700">{saveError}</p>
          )}
          <button
            type="submit"
            lang="en"
            className="min-h-[44px] rounded-lg bg-[var(--action)] px-5 py-2 text-sm font-semibold text-[var(--action-text)] hover:bg-[var(--action-hover)]"
          >
            Save Override (SQLite Only — JSON Never Modified)
          </button>
        </form>
      )}

      {tab === "glossary" && (
        <form
          lang="en"
          onSubmit={handleSaveGlossary}
          className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
        >
          <label
            htmlFor="admin-glossary-json"
            className="block text-helper font-semibold text-slate-700"
          >
            Glossary JSON (<code>data/glossary.json</code>)
          </label>
          <textarea
            id="admin-glossary-json"
            rows={18}
            value={glossaryJson}
            onChange={(e) => setGlossaryJson(e.target.value)}
            className="w-full rounded-lg border border-slate-300 p-3 font-mono text-helper"
          />
          {glossaryMsg && (
            <p role="status" className="text-helper font-semibold text-emerald-700">{glossaryMsg}</p>
          )}
          {glossaryError && (
            <p role="alert" className="text-helper font-semibold text-rose-700">{glossaryError}</p>
          )}
          <button
            type="submit"
            className="min-h-[44px] rounded-lg bg-[var(--action)] px-4 py-2 text-sm font-semibold text-[var(--action-text)] hover:bg-[var(--action-hover)]"
          >
            Save Glossary File
          </button>
        </form>
      )}
    </div>
  );
}

