import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getProgressReport } from "@/lib/progress";
import { formatLocalDate, isValidLocalDate } from "@/lib/streak";

export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<NextResponse> {
  const url = new URL(request.url);
  const dateParam = url.searchParams.get("localDate");
  const todayDate =
    dateParam && isValidLocalDate(dateParam) ? dateParam : formatLocalDate();

  const db = getDb();
  const report = getProgressReport(db, todayDate);
  return NextResponse.json(report);
}

