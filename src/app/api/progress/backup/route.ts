import { NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";
import {
  BackupValidationError,
  exportProgressBackup,
  importProgressBackup,
} from "@/lib/backup";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<NextResponse> {
  const db = getDb();
  const session = getSessionFromRequest(db, request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const payload = exportProgressBackup(db, session.user.id);
  return NextResponse.json(payload);
}

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const db = getDb();
    const session = getSessionFromRequest(db, request);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const body = await request.json();
    const result = importProgressBackup(db, body, session.user.id);
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    if (err instanceof BackupValidationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Invalid progress backup payload" },
      { status: 400 }
    );
  }
}

