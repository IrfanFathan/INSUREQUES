import { NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<NextResponse> {
  const db = getDb();
  const session = getSessionFromRequest(db, request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const row = db
    .prepare(
      `SELECT value FROM user_settings WHERE user_id = ? AND key = 'daily_goal'`
    )
    .get(session.user.id) as { value: string } | undefined;
  return NextResponse.json({
    dailyGoal: Math.max(1, Number.parseInt(row?.value ?? "10", 10) || 10),
  });
}

export async function PUT(request: Request): Promise<NextResponse> {
  try {
    const db = getDb();
    const session = getSessionFromRequest(db, request);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const body = await request.json();
    const goal = Number.parseInt(String(body.dailyGoal), 10);
    if (!Number.isFinite(goal) || goal < 1 || goal > 278) {
      return NextResponse.json(
        { error: "dailyGoal must be between 1 and 278" },
        { status: 400 }
      );
    }
    db.prepare(
      `INSERT INTO user_settings (user_id, key, value) VALUES (?, 'daily_goal', ?)
       ON CONFLICT(user_id, key) DO UPDATE SET value = excluded.value`
    ).run(session.user.id, String(goal));
    return NextResponse.json({ dailyGoal: goal });
  } catch {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }
}

