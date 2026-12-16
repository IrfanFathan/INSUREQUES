import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getUsableQuestionIdsSet } from "@/lib/questions";

export const dynamic = "force-dynamic";

export async function GET(): Promise<NextResponse> {
  const db = getDb();
  const rows = db
    .prepare(`SELECT question_id, created_at FROM bookmarks ORDER BY created_at DESC`)
    .all() as { question_id: string; created_at: string }[];
  return NextResponse.json({
    bookmarks: rows.map((r) => r.question_id),
  });
}

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const body = await request.json();
    const questionId = String(body.questionId ?? "").trim().toUpperCase();
    if (!getUsableQuestionIdsSet().has(questionId)) {
      return NextResponse.json({ error: "Invalid questionId" }, { status: 404 });
    }
    const db = getDb();
    const existing = db
      .prepare(`SELECT question_id FROM bookmarks WHERE question_id = ?`)
      .get(questionId);
    if (existing) {
      db.prepare(`DELETE FROM bookmarks WHERE question_id = ?`).run(questionId);
      return NextResponse.json({ questionId, bookmarked: false });
    }
    db.prepare(
      `INSERT INTO bookmarks (question_id, created_at) VALUES (?, ?)`
    ).run(questionId, new Date().toISOString());
    return NextResponse.json({ questionId, bookmarked: true });
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}

