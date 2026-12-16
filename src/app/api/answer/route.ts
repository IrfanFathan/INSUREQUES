import { NextResponse } from "next/server";
import { AnswerValidationError, submitAnswer } from "@/lib/answers";
import { getDb } from "@/lib/db";

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const body = await request.json();
    const db = getDb();
    const result = submitAnswer(db, {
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

