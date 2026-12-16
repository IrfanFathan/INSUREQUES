"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Lock, Shield } from "lucide-react";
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
  const [authError, setAuthError] = useState<string | null>(null);
  const [tab, setTab] = useState<"reports" | "questions" | "glossary">(
    "reports"
  );

  const [reports, setReports] = useState<AdminReport[]>([]);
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

  const [glossaryJson, setGlossaryJson] = useState("");
  const [glossaryMsg, setGlossaryMsg] = useState<string | null>(null);

  const loadAdminData = useCallback(async (pwd: string) => {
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
    const repData = await repRes.json();
    const qData = await qRes.json();
    const gData = await gRes.json();
    setReports(repData.reports ?? []);
    setQuestions(qData.questions ?? []);
    setGlossaryJson(JSON.stringify(gData.terms ?? [], null, 2));
    setAuthed(true);
    setAuthError(null);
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
    await loadAdminData(password);
  }

  async function handleSaveQuestion(e: React.FormEvent) {
    e.preventDefault();
    setSaveMsg(null);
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
    if (res.ok) {
      setSaveMsg(`Saved override for ${selectedQid} in SQLite.`);
      await loadAdminData(password);
    }
  }

  async function handleResolveReport(id: number, status: "resolved" | "open") {
    const res = await fetch(`/api/admin/reports/${id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "x-admin-password": password,
      },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      await loadAdminData(password);
    }
  }

  async function handleSaveGlossary(e: React.FormEvent) {
    e.preventDefault();
    setGlossaryMsg(null);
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
        setGlossaryMsg("Failed to save glossary.");
      }
    } catch {
      setGlossaryMsg("Invalid JSON syntax.");
    }
  }

  if (!authed) {
    return (
      <section lang="en" className="mx-auto max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2">
          <Lock className="h-5 w-5 text-slate-800" aria-hidden="true" />
          <h1 className="text-lg font-bold text-slate-900">Admin Sign In</h1>
        </div>
        <p className="mt-1 text-helper text-slate-600">
          Enter the password configured in the <code>ADMIN_PASSWORD</code>{" "}
          environment variable.
        </p>
        <form onSubmit={handleLogin} className="mt-4 space-y-3">
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Admin password"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          {authError && (
            <p role="alert" className="text-helper font-medium text-rose-700">
              {authError}
            </p>
          )}
          <button
            type="submit"
            className="min-h-[40px] w-full rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
          >
            Unlock Admin
          </button>
        </form>
      </section>
    );
  }

  return (
    <div className="space-y-4">
      <div lang="en" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center gap-2">
          <Shield className="h-5 w-5 text-teal-700" aria-hidden="true" />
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
              className={`min-h-[36px] rounded-lg border px-3 py-1 text-helper font-semibold tabular-nums ${
                tab === t.id
                  ? "border-teal-700 bg-teal-700 text-white"
                  : "border-slate-200 bg-slate-50 text-slate-700"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {tab === "reports" && (
        <div className="space-y-4">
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
                      className="rounded border border-slate-300 px-2.5 py-1 text-helper font-semibold hover:bg-slate-50"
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
                      className="inline-flex items-center gap-1 rounded bg-teal-700 px-2.5 py-1 text-helper font-semibold text-white"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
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
          <div lang="en" className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-helper font-semibold text-slate-700">
              Select Question
              <select
                value={selectedQid}
                onChange={(e) => setSelectedQid(e.target.value)}
                className="ml-2 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm tabular-nums"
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

            <label className="flex items-center gap-2 text-helper font-semibold text-slate-800">
              <input
                type="checkbox"
                checked={!editNeedsReview}
                onChange={(e) => setEditNeedsReview(!e.target.checked)}
              />
              Mark as Reviewed (clear source warning)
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

              <div lang="en" className="grid grid-cols-2 gap-2">
                <label className="block text-helper font-semibold text-slate-700">
                  Explanation Status
                  <select
                    value={editExplStatus}
                    onChange={(e) =>
                      setEditExplStatus(e.target.value as ExplanationStatus)
                    }
                    className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-helper"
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
                    className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-helper"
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
            <p lang="en" className="text-helper font-semibold text-emerald-700">{saveMsg}</p>
          )}
          <button
            type="submit"
            lang="en"
            className="min-h-[42px] rounded-lg bg-teal-700 px-5 py-2 text-sm font-semibold text-white hover:bg-teal-800"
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
          <p className="text-helper text-slate-600">
            Edit <code>data/glossary.json</code> directly.
          </p>
          <textarea
            rows={18}
            value={glossaryJson}
            onChange={(e) => setGlossaryJson(e.target.value)}
            className="w-full rounded-lg border border-slate-300 p-3 font-mono text-helper"
          />
          {glossaryMsg && (
            <p className="text-helper font-semibold text-teal-800">{glossaryMsg}</p>
          )}
          <button
            type="submit"
            className="min-h-[40px] rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
          >
            Save Glossary File
          </button>
        </form>
      )}
    </div>
  );
}

