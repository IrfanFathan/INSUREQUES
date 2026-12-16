import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getSourceIssues } from "@/lib/questions";

export const dynamic = "force-dynamic";

export async function GET(): Promise<NextResponse> {
  const db = getDb();
  const issues = getSourceIssues(db);
  return NextResponse.json({ issues });
}

