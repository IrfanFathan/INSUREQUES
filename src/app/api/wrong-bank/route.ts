import { NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { findGlossaryMatchesInText, loadGlossary } from "@/lib/glossary";
import { getMergedQuestions, toPublicQuestion } from "@/lib/questions";
import type { MistakeTag, OptionKey } from "@/lib/types";

export const dynamic = "force-dynamic";

interface WrongBankRow {
  question_id: string;
  consecutive_correct: number;
  interval_days: number;
  next_review_at: string;
  last_wrong_at: string;
  last_mistake_tag: MistakeTag | null;
  last_selected_option: OptionKey | null;
  confused_with_option: OptionKey | null;
}

export async function GET(request: Request): Promise<NextResponse> {
  const db = getDb();
  const session = getSessionFromRequest(db, request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const rows = db
    .prepare(
      `SELECT question_id, consecutive_correct, interval_days, next_review_at,
              last_wrong_at, last_mistake_tag, last_selected_option, confused_with_option
       FROM wrong_bank
       WHERE user_id = ?
       ORDER BY next_review_at ASC, last_wrong_at DESC`
    )
    .all(session.user.id) as WrongBankRow[];

  const bookmarkRows = db
    .prepare(`SELECT question_id FROM bookmarks WHERE user_id = ?`)
    .all(session.user.id) as { question_id: string }[];
  const bookmarkedIds = new Set(bookmarkRows.map((r) => r.question_id));

  const merged = getMergedQuestions(db, { includeExcluded: false });
  const qMap = new Map(merged.map((q) => [q.id, q]));
  const glossary = loadGlossary();
  const nowIso = new Date().toISOString();

  const items = rows
    .map((r) => {
      const q = qMap.get(r.question_id);
      if (!q) return null;
      const pub = toPublicQuestion(q, bookmarkedIds);
      const matchedGlossary = findGlossaryMatchesInText(
        `${q.question_ml} ${q.options.a} ${q.options.b} ${q.options.c} ${q.options.d}`,
        glossary
      );

      // Build side-by-side options for "confused_options" without spoiling which is correct
      let confusedPair:
        | { first: { key: OptionKey; text: string }; second: { key: OptionKey; text: string } }
        | null = null;
      if (
        r.last_selected_option &&
        r.confused_with_option &&
        r.last_selected_option !== r.confused_with_option
      ) {
        const pairKeys = [r.last_selected_option, r.confused_with_option].sort() as [
          OptionKey,
          OptionKey,
        ];
        confusedPair = {
          first: { key: pairKeys[0], text: q.options[pairKeys[0]] },
          second: { key: pairKeys[1], text: q.options[pairKeys[1]] },
        };
      }

      return {
        question: pub,
        consecutiveCorrect: r.consecutive_correct,
        intervalDays: r.interval_days,
        nextReviewAt: r.next_review_at,
        dueNow: r.next_review_at <= nowIso,
        lastWrongAt: r.last_wrong_at,
        lastMistakeTag: r.last_mistake_tag,
        lastSelectedOption: r.last_selected_option,
        confusedPair,
        glossaryMatches: matchedGlossary,
        pageImageUrl: `/api/page-image?questionId=${encodeURIComponent(q.id)}`,
      };
    })
    .filter(Boolean);

  return NextResponse.json({
    total: items.length,
    dueCount: items.filter((i) => i?.dueNow).length,
    items,
  });
}

