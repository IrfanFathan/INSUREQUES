import { NextResponse } from "next/server";
import { isAuthorizedAdminRequest } from "@/lib/admin-auth";
import { getDb } from "@/lib/db";
import {
  getAllQuestionIdsSet,
  getMergedQuestions,
} from "@/lib/questions";
import type { ExplanationStatus, TopicId } from "@/lib/types";

export const dynamic = "force-dynamic";

const VALID_EXPLANATION_STATUSES = new Set<ExplanationStatus>([
  "human-written",
  "AI-drafted, unreviewed",
]);

const VALID_TOPICS = new Set<TopicId>([
  "policy_basics",
  "underwriting",
  "claims",
  "regulations",
  "riders_and_products",
  "other",
]);

export async function GET(request: Request): Promise<NextResponse> {
  if (!isAuthorizedAdminRequest(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const db = getDb();
  const questions = getMergedQuestions(db, { includeExcluded: true });
  return NextResponse.json({ questions });
}

export async function PATCH(request: Request): Promise<NextResponse> {
  if (!isAuthorizedAdminRequest(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const questionId = String(body.questionId ?? "").trim().toUpperCase();
    if (!getAllQuestionIdsSet().has(questionId)) {
      return NextResponse.json(
        { error: `Unknown questionId '${questionId}'` },
        { status: 404 }
      );
    }

    const db = getDb();
    const nowIso = new Date().toISOString();

    const explanationStatus =
      body.explanation_status &&
      VALID_EXPLANATION_STATUSES.has(body.explanation_status)
        ? body.explanation_status
        : null;

    const existing = db
      .prepare(`SELECT * FROM question_overrides WHERE question_id = ?`)
      .get(questionId) as
      | {
          question_ml: string | null;
          option_a: string | null;
          option_b: string | null;
          option_c: string | null;
          option_d: string | null;
          explanation_ml: string | null;
          explanation_status: string | null;
          needs_review: number | null;
          review_reason: string | null;
        }
      | undefined;

    const nextQuestionMl =
      body.question_ml !== undefined
        ? String(body.question_ml)
        : (existing?.question_ml ?? null);
    const nextOptA =
      body.options?.a !== undefined
        ? String(body.options.a)
        : (existing?.option_a ?? null);
    const nextOptB =
      body.options?.b !== undefined
        ? String(body.options.b)
        : (existing?.option_b ?? null);
    const nextOptC =
      body.options?.c !== undefined
        ? String(body.options.c)
        : (existing?.option_c ?? null);
    const nextOptD =
      body.options?.d !== undefined
        ? String(body.options.d)
        : (existing?.option_d ?? null);
    const nextExpl =
      body.explanation_ml !== undefined
        ? String(body.explanation_ml)
        : (existing?.explanation_ml ?? null);
    const nextExplStatus =
      body.explanation_status !== undefined
        ? explanationStatus
        : (existing?.explanation_status ?? null);
    const nextNeedsReview =
      body.needs_review !== undefined
        ? body.needs_review
          ? 1
          : 0
        : (existing?.needs_review ?? null);
    const nextReviewReason =
      body.review_reason !== undefined
        ? String(body.review_reason)
        : (existing?.review_reason ?? null);

    db.prepare(
      `INSERT INTO question_overrides
        (question_id, question_ml, option_a, option_b, option_c, option_d,
         explanation_ml, explanation_status, needs_review, review_reason, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(question_id) DO UPDATE SET
         question_ml = excluded.question_ml,
         option_a = excluded.option_a,
         option_b = excluded.option_b,
         option_c = excluded.option_c,
         option_d = excluded.option_d,
         explanation_ml = excluded.explanation_ml,
         explanation_status = excluded.explanation_status,
         needs_review = excluded.needs_review,
         review_reason = excluded.review_reason,
         updated_at = excluded.updated_at`
    ).run(
      questionId,
      nextQuestionMl,
      nextOptA,
      nextOptB,
      nextOptC,
      nextOptD,
      nextExpl,
      nextExplStatus,
      nextNeedsReview,
      nextReviewReason,
      nowIso
    );

    if (body.topic && VALID_TOPICS.has(body.topic)) {
      db.prepare(
        `INSERT INTO topic_overrides (question_id, topic, unsure, updated_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(question_id) DO UPDATE SET
           topic = excluded.topic,
           unsure = excluded.unsure,
           updated_at = excluded.updated_at`
      ).run(questionId, body.topic, body.topic_unsure ? 1 : 0, nowIso);
    }

    const updated = getMergedQuestions(db, { includeExcluded: true }).find(
      (q) => q.id === questionId
    );
    return NextResponse.json({ ok: true, question: updated });
  } catch {
    return NextResponse.json(
      { error: "Invalid admin update payload" },
      { status: 400 }
    );
  }
}

