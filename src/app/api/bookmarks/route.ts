import { NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getUsableQuestionIdsSet } from "@/lib/questions";

export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<NextResponse> {
  const db = getDb();
  const session = getSessionFromRequest(db, request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const rows = db
    .prepare(
      `SELECT question_id, created_at FROM bookmarks WHERE user_id = ? ORDER BY created_at DESC`
    )
    .all(session.user.id) as { question_id: string; created_at: string }[];
  return NextResponse.json({
    bookmarks: rows.map((r) => r.question_id),
  });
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
    if (!getUsableQuestionIdsSet().has(questionId)) {
      return NextResponse.json({ error: "Invalid questionId" }, { status: 404 });
    }
    const existing = db
      .prepare(
        `SELECT question_id FROM bookmarks WHERE user_id = ? AND question_id = ?`
      )
      .get(session.user.id, questionId);
    if (existing) {
      db.prepare(
        `DELETE FROM bookmarks WHERE user_id = ? AND question_id = ?`
      ).run(session.user.id, questionId);
      return NextResponse.json({ questionId, bookmarked: false });
    }
    db.prepare(
      `INSERT INTO bookmarks (user_id, question_id, created_at) VALUES (?, ?, ?)`
    ).run(session.user.id, questionId, new Date().toISOString());
    return NextResponse.json({ questionId, bookmarked: true });
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}

