"use client";

import { useId, useState, type ReactNode } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type {
  ConfidenceStat,
  MistakeStat,
  RangeStat,
  TopicStat,
} from "@/lib/progress";
import { MISTAKE_TAGS } from "@/lib/labels";

export const MIN_ATTEMPTS_FOR_CHART = 5;

function ChartSectionCard({
  title,
  summary,
  attemptCount,
  showTableDefault = false,
  table,
  chart,
}: {
  title: string;
  summary: string;
  attemptCount: number;
  showTableDefault?: boolean;
  table: ReactNode;
  chart: ReactNode;
}) {
  const [showTable, setShowTable] = useState(showTableDefault);
  const headingId = useId();
  const enoughData = attemptCount >= MIN_ATTEMPTS_FOR_CHART;

  return (
    <section
      aria-labelledby={headingId}
      className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <h2 id={headingId} className="text-sm font-bold text-slate-900">
            {title}
          </h2>
          <p className="mt-1 text-helper text-slate-600">{summary}</p>
        </div>
        <button
          type="button"
          aria-pressed={showTable}
          onClick={() => setShowTable((v) => !v)}
          className="min-h-[44px] shrink-0 rounded-md border border-[var(--border-input)] bg-white px-3 py-2 text-helper font-semibold text-slate-800 hover:bg-slate-50"
        >
          {showTable ? "Show as chart" : "Show as table"}
        </button>
      </div>

      <div className="mt-3">
        {showTable ? (
          <div className="overflow-x-auto">{table}</div>
        ) : !enoughData ? (
          <p className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-center text-sm text-slate-600 tabular-nums">
            Not enough attempts yet ({attemptCount} of {MIN_ATTEMPTS_FOR_CHART})
          </p>
        ) : (
          <div className="h-[260px] w-full min-w-0">{chart}</div>
        )}
      </div>
    </section>
  );
}

export function RangeAccuracyChart({
  byRange,
  showTableDefault = false,
}: {
  byRange: RangeStat[];
  showTableDefault?: boolean;
}) {
  const totalAttempts = byRange.reduce((sum, r) => sum + r.attempted, 0);
  const best = [...byRange]
    .filter((r) => r.attempted > 0)
    .sort((a, b) => b.accuracyPct - a.accuracyPct)[0];
  const summary =
    totalAttempts === 0
      ? "No range attempts recorded yet across the 278-question pool."
      : `Across ${totalAttempts} attempts, your highest accuracy is ${best?.accuracyPct ?? 0}% in ${best?.label ?? "Q001–Q050"}.`;

  return (
    <ChartSectionCard
      title="Accuracy by Question Range"
      summary={summary}
      attemptCount={totalAttempts}
      showTableDefault={showTableDefault}
      table={
        <table className="w-full border-collapse text-left text-table">
          <thead>
            <tr className="border-b border-slate-200 text-helper font-semibold text-slate-700">
              <th scope="col" className="py-2 pr-3">Range</th>
              <th scope="col" className="py-2 pr-3">Attempted</th>
              <th scope="col" className="py-2 pr-3">Correct</th>
              <th scope="col" className="py-2">Accuracy</th>
            </tr>
          </thead>
          <tbody>
            {byRange.map((r) => (
              <tr key={r.label} className="border-b border-slate-100 tabular-nums">
                <td className="py-2 pr-3 font-medium text-slate-900">{r.label}</td>
                <td className="py-2 pr-3 text-slate-700">{r.attempted}</td>
                <td className="py-2 pr-3 text-slate-700">{r.correct}</td>
                <td className="py-2 font-semibold text-slate-900">{r.accuracyPct}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      }
      chart={
        <ResponsiveContainer
          width="100%"
          height={260}
          initialDimension={{ width: 460, height: 260 }}
        >
          <BarChart data={byRange} margin={{ top: 12, right: 12, left: 0, bottom: 24 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e2" />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 12, fill: "#161616" }}
              label={{ value: "Question Range", position: "insideBottom", offset: -14, fontSize: 12, fill: "#6b6b68" }}
            />
            <YAxis
              domain={[0, 100]}
              tick={{ fontSize: 12, fill: "#161616" }}
              unit="%"
              label={{ value: "Accuracy %", angle: -90, position: "insideLeft", fontSize: 12, fill: "#6b6b68" }}
            />
            <Tooltip />
            <Bar dataKey="accuracyPct" name="Accuracy %" fill="#161616" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      }
    />
  );
}

export function ConfidenceAccuracyChart({
  byConfidence,
  showTableDefault = false,
}: {
  byConfidence: ConfidenceStat[];
  showTableDefault?: boolean;
}) {
  const totalAttempts = byConfidence.reduce((sum, c) => sum + c.total, 0);
  const sureStat = byConfidence.find((c) => c.confidence === "sure");
  const sureWrongCount = sureStat ? sureStat.total - sureStat.correct : 0;
  const sureWrongPct =
    sureStat && sureStat.total > 0
      ? Math.round((sureWrongCount / sureStat.total) * 100)
      : 0;

  const chartData = byConfidence.map((c) => ({
    label: c.confidence.charAt(0).toUpperCase() + c.confidence.slice(1),
    accuracyPct: c.accuracyPct,
    sureButWrongPct:
      c.confidence === "sure" && c.total > 0
        ? Math.round(((c.total - c.correct) / c.total) * 100)
        : 0,
    total: c.total,
    correct: c.correct,
  }));

  const summary =
    totalAttempts === 0
      ? "No confidence-tagged attempts recorded yet."
      : `Across ${totalAttempts} attempts, Sure answers are ${sureStat?.accuracyPct ?? 0}% accurate with ${sureWrongPct}% sure-but-wrong.`;

  return (
    <ChartSectionCard
      title="Accuracy by Confidence Level"
      summary={summary}
      attemptCount={totalAttempts}
      showTableDefault={showTableDefault}
      table={
        <table className="w-full border-collapse text-left text-table">
          <thead>
            <tr className="border-b border-slate-200 text-helper font-semibold text-slate-700">
              <th scope="col" className="py-2 pr-3">Confidence</th>
              <th scope="col" className="py-2 pr-3">Correct / Total</th>
              <th scope="col" className="py-2 pr-3">Accuracy</th>
              <th scope="col" className="py-2">Sure but wrong</th>
            </tr>
          </thead>
          <tbody>
            {chartData.map((row) => (
              <tr key={row.label} className="border-b border-slate-100 tabular-nums">
                <td className="py-2 pr-3 font-medium text-slate-900">{row.label}</td>
                <td className="py-2 pr-3 text-slate-700">{row.correct}/{row.total}</td>
                <td className="py-2 pr-3 font-semibold text-slate-900">{row.accuracyPct}%</td>
                <td className="py-2 text-slate-700">
                  {row.label === "Sure" ? `${row.sureButWrongPct}%` : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      }
      chart={
        <ResponsiveContainer
          width="100%"
          height={260}
          initialDimension={{ width: 460, height: 260 }}
        >
          <BarChart data={chartData} margin={{ top: 12, right: 12, left: 0, bottom: 8 }}>
            <defs>
              <pattern
                id="sure-wrong-hatch"
                width="8"
                height="8"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(45)"
              >
                <rect width="8" height="8" fill="#fff1f2" />
                <line x1="0" y1="0" x2="0" y2="8" stroke="#be123c" strokeWidth="3" />
              </pattern>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e2" />
            <XAxis dataKey="label" tick={{ fontSize: 12, fill: "#161616" }} />
            <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 12, fill: "#161616" }} />
            <Tooltip />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Bar dataKey="accuracyPct" name="Correct %" fill="#161616" radius={[4, 4, 0, 0]} />
            <Bar
              dataKey="sureButWrongPct"
              name="Sure but wrong % (hatched)"
              fill="url(#sure-wrong-hatch)"
              stroke="#be123c"
              strokeWidth={1}
              radius={[4, 4, 0, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
      }
    />
  );
}

export function MistakeTagsChart({
  mistakeCounts,
  showTableDefault = false,
}: {
  mistakeCounts: MistakeStat[];
  showTableDefault?: boolean;
}) {
  const tagLabel = (tag: string) =>
    MISTAKE_TAGS.find((t) => t.value === tag)?.label ?? tag;

  const sorted = [...mistakeCounts]
    .sort((a, b) => b.count - a.count)
    .map((m) => ({
      tag: m.tag,
      label: tagLabel(m.tag),
      count: m.count,
    }));
  const totalTagged = sorted.reduce((sum, m) => sum + m.count, 0);
  const top = sorted[0];
  const summary =
    totalTagged === 0
      ? "No mistake tags recorded yet."
      : `${top.label} is your most frequent mistake tag (${top.count} of ${totalTagged} tagged mistakes).`;

  return (
    <ChartSectionCard
      title="Mistake Tag Breakdown"
      summary={summary}
      attemptCount={totalTagged}
      showTableDefault={showTableDefault}
      table={
        sorted.length === 0 ? (
          <p className="text-helper text-slate-600">No mistake tags recorded yet.</p>
        ) : (
          <table className="w-full border-collapse text-left text-table">
            <thead>
              <tr className="border-b border-slate-200 text-helper font-semibold text-slate-700">
                <th scope="col" className="py-2 pr-3">Mistake Tag</th>
                <th scope="col" className="py-2">Count</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((m) => (
                <tr key={m.tag} className="border-b border-slate-100 tabular-nums">
                  <td className="py-2 pr-3 font-medium text-slate-900">{m.label}</td>
                  <td className="py-2 font-semibold text-slate-900">{m.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )
      }
      chart={
        <ResponsiveContainer
          width="100%"
          height={260}
          initialDimension={{ width: 460, height: 260 }}
        >
          <BarChart
            layout="vertical"
            data={sorted}
            margin={{ top: 8, right: 24, left: 12, bottom: 8 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e2" />
            <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12, fill: "#161616" }} />
            <YAxis
              type="category"
              dataKey="label"
              width={130}
              tick={{ fontSize: 12, fill: "#161616" }}
            />
            <Tooltip />
            <Bar dataKey="count" name="Mistakes" fill="#161616" radius={[0, 4, 4, 0]}>
              <LabelList dataKey="count" position="right" style={{ fontSize: 12, fill: "#161616" }} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      }
    />
  );
}

export function TopicAccuracyChart({
  byTopic,
  showTableDefault = false,
}: {
  byTopic: TopicStat[];
  showTableDefault?: boolean;
}) {
  const totalAttempts = byTopic.reduce((sum, t) => sum + t.attempted, 0);
  const activeTopics = byTopic.filter((t) => t.attempted > 0);
  const topTopic = [...activeTopics].sort((a, b) => b.accuracyPct - a.accuracyPct)[0];

  const chartData = byTopic.map((t) => ({
    ...t,
    shortLabel: t.label.length > 14 ? `${t.label.slice(0, 12)}…` : t.label,
    attemptBadge: `${t.attempted} att.`,
  }));

  const summary =
    totalAttempts === 0
      ? "No topic attempts recorded yet."
      : `Across ${totalAttempts} topic attempts, ${topTopic?.label ?? "Policy Basics"} leads at ${topTopic?.accuracyPct ?? 0}% accuracy.`;

  return (
    <ChartSectionCard
      title="Accuracy by Topic"
      summary={summary}
      attemptCount={totalAttempts}
      showTableDefault={showTableDefault}
      table={
        <table className="w-full border-collapse text-left text-table">
          <thead>
            <tr className="border-b border-slate-200 text-helper font-semibold text-slate-700">
              <th scope="col" className="py-2 pr-3">Topic</th>
              <th scope="col" className="py-2 pr-3">Questions</th>
              <th scope="col" className="py-2 pr-3">Attempted</th>
              <th scope="col" className="py-2 pr-3">Correct</th>
              <th scope="col" className="py-2">Accuracy</th>
            </tr>
          </thead>
          <tbody>
            {byTopic.map((t) => (
              <tr key={t.topic} className="border-b border-slate-100 tabular-nums">
                <td className="py-2 pr-3 font-medium text-slate-900">{t.label}</td>
                <td className="py-2 pr-3 text-slate-700">{t.totalQuestions}</td>
                <td className="py-2 pr-3 text-slate-700">{t.attempted}</td>
                <td className="py-2 pr-3 text-slate-700">{t.correct}</td>
                <td className="py-2 font-semibold text-slate-900">{t.accuracyPct}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      }
      chart={
        <ResponsiveContainer
          width="100%"
          height={260}
          initialDimension={{ width: 460, height: 260 }}
        >
          <BarChart data={chartData} margin={{ top: 20, right: 12, left: 0, bottom: 20 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e2" />
            <XAxis
              dataKey="shortLabel"
              tick={{ fontSize: 12, fill: "#161616" }}
              interval={0}
              angle={-15}
              textAnchor="end"
              height={48}
            />
            <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 12, fill: "#161616" }} />
            <Tooltip />
            <Bar dataKey="accuracyPct" name="Accuracy %" fill="#161616" radius={[4, 4, 0, 0]}>
              <LabelList
                dataKey="attemptBadge"
                position="top"
                style={{ fontSize: 12, fill: "#6b6b68" }}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      }
    />
  );
}

