import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(): Promise<NextResponse> {
  const db = getDb();
  const row = db
    .prepare(`SELECT value FROM user_settings WHERE key = 'daily_goal'`)
    .get() as { value: string } | undefined;
  return NextResponse.json({
    dailyGoal: Math.max(1, Number.parseInt(row?.value ?? "10", 10) || 10),
  });
}

export async function PUT(request: Request): Promise<NextResponse> {
  try {
    const body = await request.json();
    const goal = Number.parseInt(String(body.dailyGoal), 10);
    if (!Number.isFinite(goal) || goal < 1 || goal > 278) {
      return NextResponse.json(
        { error: "dailyGoal must be between 1 and 278" },
        { status: 400 }
      );
    }
    const db = getDb();
    db.prepare(
      `INSERT INTO user_settings (key, value) VALUES ('daily_goal', ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`
    ).run(String(goal));
    return NextResponse.json({ dailyGoal: goal });
  } catch {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }
}

