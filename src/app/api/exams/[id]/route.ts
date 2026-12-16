import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getExamPublic } from "@/lib/exam";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  const { id } = await context.params;
  const db = getDb();
  const data = getExamPublic(db, id);
  if (!data) {
    return NextResponse.json({ error: "Exam not found" }, { status: 404 });
  }
  return NextResponse.json(data);
}

