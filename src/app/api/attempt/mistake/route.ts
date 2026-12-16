import { NextResponse } from "next/server";
import { AnswerValidationError, tagMistake } from "@/lib/answers";
import { getDb } from "@/lib/db";

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const body = await request.json();
    const db = getDb();
    const attemptId = Number(body.attemptId);
    const questionId = String(body.questionId ?? "").trim();
    if (!Number.isFinite(attemptId) || !questionId) {
      return NextResponse.json(
        { error: "attemptId and questionId are required" },
        { status: 400 }
      );
    }
    tagMistake(db, {
      attemptId,
      questionId,
      mistakeTag: body.mistakeTag,
      confusedWithOption: body.confusedWithOption ?? null,
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AnswerValidationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to save mistake tag" },
      { status: 400 }
    );
  }
}

