import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getMergedQuestionById, toPublicQuestion } from "@/lib/questions";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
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

  const bookmarkRow = db
    .prepare(`SELECT question_id FROM bookmarks WHERE question_id = ?`)
    .get(normalizedId) as { question_id: string } | undefined;

  const bookmarkedIds = bookmarkRow ? new Set([normalizedId]) : new Set<string>();

  return NextResponse.json({
    question: toPublicQuestion(question, bookmarkedIds),
  });
}

