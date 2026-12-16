import { NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getProgressReport } from "@/lib/progress";
import { formatLocalDate, isValidLocalDate } from "@/lib/streak";

export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<NextResponse> {
  const db = getDb();
  const session = getSessionFromRequest(db, request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(request.url);
  const dateParam = url.searchParams.get("localDate");
  const todayDate =
    dateParam && isValidLocalDate(dateParam) ? dateParam : formatLocalDate();

  const report = getProgressReport(db, todayDate, session.user.id);
  return NextResponse.json(report);
}

