import { NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { createExam } from "@/lib/exam";

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const db = getDb();
    const session = getSessionFromRequest(db, request);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const body = await request.json();
    const result = createExam(db, {
      userId: session.user.id,
      questionCount: Number(body.questionCount ?? 25),
      timeLimitMinutes: Number(body.timeLimitMinutes ?? 30),
      topic: body.topic ?? "all",
    });
    return NextResponse.json(result);
  } catch {
    return NextResponse.json(
      { error: "Failed to create exam" },
      { status: 400 }
    );
  }
}

