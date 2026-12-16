import { NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getMergedQuestionById, toPublicQuestion } from "@/lib/questions";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  const { id } = await context.params;
  const normalizedId = id.trim().toUpperCase();
  const db = getDb();

  const question = getMergedQuestionById(db, normalizedId, {
    includeExcluded: false,
  });
  if (!question) {
    return NextResponse.json(
      { error: `Question '${normalizedId}' not found in usable pool` },
      { status: 404 }
    );
  }

  const session = getSessionFromRequest(db, request);
  const bookmarkRow = session
    ? (db
        .prepare(
          `SELECT question_id FROM bookmarks WHERE user_id = ? AND question_id = ?`
        )
        .get(session.user.id, normalizedId) as { question_id: string } | undefined)
    : undefined;

  const bookmarkedIds = bookmarkRow ? new Set([normalizedId]) : new Set<string>();

  return NextResponse.json({
    question: toPublicQuestion(question, bookmarkedIds),
  });
}

