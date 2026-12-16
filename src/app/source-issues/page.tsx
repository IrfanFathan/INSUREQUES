"use client";

import { useEffect, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { BilingualText } from "@/components/BilingualText";
import type { SourceIssueQuestion } from "@/lib/types";

export default function SourceIssuesPage() {
  const [issues, setIssues] = useState<SourceIssueQuestion[]>([]);

  useEffect(() => {
    fetch("/api/source-issues")
      .then((r) => r.json())
      .then((d) => setIssues(d.issues ?? []))
      .catch(() => {});
  }, []);

  return (
    <div className="space-y-4">
      <div lang="en" className="rounded-xl border border-amber-300 bg-amber-50 p-4 shadow-sm">
        <div className="flex items-center gap-2">
          <AlertTriangle
            className="h-5 w-5 text-amber-700"
            aria-hidden="true"
          />
          <h1 className="text-xl font-bold text-amber-950">
            Source-Incomplete Questions (Excluded from Pools)
          </h1>
        </div>
        <p className="mt-1 text-helper text-amber-900 tabular-nums sm:text-sm">
          These questions are incomplete or corrupted in the original source PDF
          and are automatically excluded from all practice and exam pools (leaving
          278 usable questions).
        </p>
      </div>

      <div className="space-y-4">
        {issues.map((item) => (
          <article
            key={item.id}
            className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
          >
            <div lang="en" className="flex flex-wrap items-center justify-between gap-2">
              <span className="rounded bg-slate-900 px-2 py-0.5 text-helper font-bold text-white tabular-nums">
                {item.id}
              </span>
              <span className="text-helper text-slate-600 tabular-nums">
                Source Page {item.source_page}
              </span>
            </div>

            <div lang="en" className="mt-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-helper font-medium text-amber-950">
              Reason: <BilingualText text={item.review_reason} />
            </div>

            <p lang="ml" className="mt-3 whitespace-pre-line text-ml-body text-slate-800">
              {item.question_ml}
            </p>

            <div className="mt-3 overflow-x-auto rounded border border-slate-200">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/api/page-image?questionId=${encodeURIComponent(item.id)}`}
                alt={`Source PDF page ${item.source_page} for ${item.id}`}
                className="h-auto w-full max-w-full"
              />
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

