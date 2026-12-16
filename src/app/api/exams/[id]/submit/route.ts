import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { submitExam } from "@/lib/exam";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const db = getDb();
    const result = submitExam(db, {
      examId: id,
      answers: body.answers ?? {},
      confidences: body.confidences ?? {},
      elapsedSeconds: Number(body.elapsedSeconds ?? 1),
      localDate: body.localDate,
    });
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to submit exam" },
      { status: 400 }
    );
  }
}

