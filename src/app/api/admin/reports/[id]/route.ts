import { NextResponse } from "next/server";
import { isAuthorizedAdminRequest } from "@/lib/admin-auth";
import { getDb } from "@/lib/db";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  if (!isAuthorizedAdminRequest(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await context.params;
  const reportId = Number.parseInt(id, 10);
  if (!Number.isFinite(reportId)) {
    return NextResponse.json({ error: "Invalid report ID" }, { status: 400 });
  }
  const body = await request.json();
  const status = body.status === "open" ? "open" : "resolved";
  const resolvedAt = status === "resolved" ? new Date().toISOString() : null;

  const db = getDb();
  const info = db
    .prepare(`UPDATE reports SET status = ?, resolved_at = ? WHERE id = ?`)
    .run(status, resolvedAt, reportId);

  if (info.changes === 0) {
    return NextResponse.json({ error: "Report not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true, id: reportId, status });
}

