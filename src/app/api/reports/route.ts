import { NextResponse } from "next/server";
import { isAuthorizedAdminRequest } from "@/lib/admin-auth";
import { getSessionFromRequest } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getAllQuestionIdsSet, getMergedQuestions } from "@/lib/questions";

export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<NextResponse> {
  if (!isAuthorizedAdminRequest(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT id, question_id, note, status, created_at, resolved_at
       FROM reports
       ORDER BY CASE WHEN status = 'open' THEN 0 ELSE 1 END, created_at DESC`
    )
    .all() as {
    id: number;
    question_id: string;
    note: string;
    status: string;
    created_at: string;
    resolved_at: string | null;
  }[];

  const all = getMergedQuestions(db, { includeExcluded: true });
  const qMap = new Map(all.map((q) => [q.id, q]));

  const reports = rows.map((r) => {
    const q = qMap.get(r.question_id);
    return {
      ...r,
      question: q
        ? {
            id: q.id,
            source_page: q.source_page,
            question_ml: q.question_ml,
            options: q.options,
            needs_review: q.needs_review,
            review_reason: q.review_reason,
            image_url: `/api/page-image?questionId=${encodeURIComponent(q.id)}`,
            full_page_url: `/api/page-image?questionId=${encodeURIComponent(q.id)}&full=1`,
          }
        : null,
    };
  });

  return NextResponse.json({ reports });
}

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const db = getDb();
    const session = getSessionFromRequest(db, request);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const body = await request.json();
    const questionId = String(body.questionId ?? "").trim().toUpperCase();
    const note = String(body.note ?? "").trim();

    if (!getAllQuestionIdsSet().has(questionId)) {
      return NextResponse.json(
        { error: `Unknown questionId '${questionId}'` },
        { status: 404 }
      );
    }
    if (!note) {
      return NextResponse.json(
        { error: "Please enter a brief description of the issue" },
        { status: 400 }
      );
    }

    const nowIso = new Date().toISOString();
    const res = db
      .prepare(
        `INSERT INTO reports (user_id, question_id, note, status, created_at)
         VALUES (?, ?, ?, 'open', ?)`
      )
      .run(session.user.id, questionId, note, nowIso);

    return NextResponse.json({
      ok: true,
      id: Number(res.lastInsertRowid),
    });
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}

