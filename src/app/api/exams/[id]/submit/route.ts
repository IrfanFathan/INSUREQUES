import { NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { submitExam } from "@/lib/exam";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  try {
    const db = getDb();
    const session = getSessionFromRequest(db, request);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const { id } = await context.params;
    const body = await request.json();
    const result = submitExam(db, {
      userId: session.user.id,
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

