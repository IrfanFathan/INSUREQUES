import { NextResponse } from "next/server";
import { AnswerValidationError, submitAnswer } from "@/lib/answers";
import { getSessionFromRequest } from "@/lib/auth";
import { getDb } from "@/lib/db";

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const db = getDb();
    const session = getSessionFromRequest(db, request);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const body = await request.json();
    const result = submitAnswer(db, {
      userId: session.user.id,
      questionId: body.questionId,
      selectedOption: body.selectedOption,
      confidence: body.confidence,
      mode: body.mode,
      examId: body.examId,
      timeSpentMs: body.timeSpentMs,
      localDate: body.localDate,
    });
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof AnswerValidationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Invalid request payload" },
      { status: 400 }
    );
  }
}

