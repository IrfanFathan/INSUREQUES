import { NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";
import { getDb } from "@/lib/db";
import {
  getMergedQuestions,
  parseQuestionNumber,
  toPublicQuestion,
} from "@/lib/questions";
import { filterQuestions } from "@/lib/search";
import type { TopicId } from "@/lib/types";

export const dynamic = "force-dynamic";

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export async function GET(request: Request): Promise<NextResponse> {
  const url = new URL(request.url);
  const mode = url.searchParams.get("mode") ?? "sequential";
  const startParam = url.searchParams.get("start");
  const endParam = url.searchParams.get("end");
  const topicParam = url.searchParams.get("topic") as
    | TopicId
    | "all"
    | "unsure"
    | null;
  const query = url.searchParams.get("q") ?? "";
  const savedOnly = url.searchParams.get("saved") === "1";

  const start = startParam ? Number.parseInt(startParam, 10) : undefined;
  const end = endParam ? Number.parseInt(endParam, 10) : undefined;

  const db = getDb();
  const session = getSessionFromRequest(db, request);
  const bookmarkRows = session
    ? (db
        .prepare(`SELECT question_id FROM bookmarks WHERE user_id = ?`)
        .all(session.user.id) as { question_id: string }[])
    : [];
  const bookmarkedIds = new Set(bookmarkRows.map((r) => r.question_id));

  const allUsable = getMergedQuestions(db, { includeExcluded: false });
  const filtered = filterQuestions(allUsable, {
    start: Number.isFinite(start) ? start : undefined,
    end: Number.isFinite(end) ? end : undefined,
    topic: topicParam ?? "all",
    query: query.length > 0 ? query : undefined,
    bookmarkedIds,
    savedOnly,
  });

  const ordered =
    mode === "random"
      ? shuffleArray(filtered)
      : [...filtered].sort(
          (a, b) => parseQuestionNumber(a.id) - parseQuestionNumber(b.id)
        );

  const questions = ordered.map((q) => toPublicQuestion(q, bookmarkedIds));

  return NextResponse.json({
    total: questions.length,
    totalUsable: allUsable.length,
    questions,
  });
}

