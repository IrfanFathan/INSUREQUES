import { cookies } from "next/headers";
import { getSessionByRawToken, SESSION_COOKIE_NAME, type AuthSession } from "./auth";
import { getDb } from "./db";

export async function getServerSession(): Promise<AuthSession | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value ?? null;
  if (!rawToken) return null;
  const db = getDb();
  return getSessionByRawToken(db, rawToken);
}

