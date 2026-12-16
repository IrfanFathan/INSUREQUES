import type { MergedQuestion, PublicQuestion, TopicId } from "./types";

/**
 * Exact-character matching for Malayalam and English search.
 * Per project specification: does NOT normalize (no NFC/NFKC) and does NOT
 * strip or equalize Zero-Width Joiner (U+200D) / Zero-Width Non-Joiner (U+200C)
 * or transliterate. Characters must match the stored text verbatim
 * (case-insensitive for ASCII Latin letters only).
 */
export function matchesExactQuery(
  q: Pick<MergedQuestion | PublicQuestion, "id" | "question_ml" | "options">,
  query: string
): boolean {
  if (!query) {
    return true;
  }
  const needle = query.replace(/[A-Z]/g, (ch) => ch.toLowerCase());
  const haystacks = [
    q.id,
    q.question_ml,
    q.options.a,
    q.options.b,
    q.options.c,
    q.options.d,
  ];
  return haystacks.some((text) =>
    text.replace(/[A-Z]/g, (ch) => ch.toLowerCase()).includes(needle)
  );
}

export function filterQuestions(
  questions: MergedQuestion[],
  params: {
    start?: number;
    end?: number;
    topic?: TopicId | "all" | "unsure";
    query?: string;
    bookmarkedIds?: Set<string>;
    savedOnly?: boolean;
  }
): MergedQuestion[] {
  return questions.filter((q) => {
    const num = Number.parseInt(q.id.replace(/^Q/i, ""), 10);
    if (params.start !== undefined && num < params.start) {
      return false;
    }
    if (params.end !== undefined && num > params.end) {
      return false;
    }
    if (params.topic && params.topic !== "all") {
      if (params.topic === "unsure") {
        if (!q.topic_unsure) return false;
      } else if (q.topic !== params.topic) {
        return false;
      }
    }
    if (params.savedOnly && params.bookmarkedIds && !params.bookmarkedIds.has(q.id)) {
      return false;
    }
    if (params.query && !matchesExactQuery(q, params.query)) {
      return false;
    }
    return true;
  });
}

