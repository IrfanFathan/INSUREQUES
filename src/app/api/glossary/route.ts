import { NextResponse } from "next/server";
import { isAuthorizedAdminRequest } from "@/lib/admin-auth";
import { loadGlossary, saveGlossary } from "@/lib/glossary";
import type { GlossaryTerm } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(): Promise<NextResponse> {
  return NextResponse.json({ terms: loadGlossary() });
}

export async function PUT(request: Request): Promise<NextResponse> {
  if (!isAuthorizedAdminRequest(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const body = await request.json();
    if (!Array.isArray(body.terms)) {
      return NextResponse.json(
        { error: "terms array is required" },
        { status: 400 }
      );
    }
    const sanitized: GlossaryTerm[] = body.terms.map((t: GlossaryTerm) => ({
      id: String(t.id ?? "").trim() || String(t.term ?? "").toLowerCase().replace(/\s+/g, "-"),
      term: String(t.term ?? "").trim(),
      aliases: Array.isArray(t.aliases)
        ? t.aliases.map((a) => String(a).trim()).filter(Boolean)
        : [],
      en_definition: String(t.en_definition ?? "").trim(),
      ml_definition: String(t.ml_definition ?? "").trim(),
    }));
    saveGlossary(sanitized);
    return NextResponse.json({ ok: true, terms: sanitized });
  } catch {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }
}

