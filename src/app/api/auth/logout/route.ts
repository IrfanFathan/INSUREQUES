import { NextResponse } from "next/server";
import {
  clearSessionCookie,
  deleteSessionByRawToken,
  extractSessionTokenFromRequest,
} from "@/lib/auth";
import { getDb } from "@/lib/db";

export async function POST(request: Request): Promise<NextResponse> {
  const rawToken = extractSessionTokenFromRequest(request);
  if (rawToken) {
    const db = getDb();
    deleteSessionByRawToken(db, rawToken);
  }
  const response = NextResponse.json({ ok: true });
  clearSessionCookie(response);
  return response;
}

