import { NextResponse } from "next/server";
import {
  BackupValidationError,
  exportProgressBackup,
  importProgressBackup,
} from "@/lib/backup";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(): Promise<NextResponse> {
  const db = getDb();
  const payload = exportProgressBackup(db);
  return NextResponse.json(payload);
}

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const body = await request.json();
    const db = getDb();
    const result = importProgressBackup(db, body);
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

