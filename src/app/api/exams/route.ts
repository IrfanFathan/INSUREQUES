import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { createExam } from "@/lib/exam";

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const body = await request.json();
    const db = getDb();
    const result = createExam(db, {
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

